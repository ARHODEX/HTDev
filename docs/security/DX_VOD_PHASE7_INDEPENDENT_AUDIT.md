# DX VOD — Phase 7 Independent Security Acceptance Audit

**Date:** 2026-11-16  
**Auditor posture:** Adversarial / independent of Phase 7 completion report  
**Scope:** Secure delivery implementation only (Dev)  
**Mode:** Audit-only — **no remediation implemented**  
**Phase 8 / Player:** Not started  

---

## 1. Executive verdict

# **FAIL**

Phase 7 is **not accepted** for Development under the stated acceptance rule (any Critical or High finding blocks acceptance).

Student-facing core authorization (session revalidation, entitlement re-check, path allowlisting, raw key delivery shape, storage-not-public) is largely sound and backed by service-level integration tests. However, **two High findings** remain: (1) review-channel playlist rewriting hardcodes student media URLs, so the claimed dual-channel delivery policy is incomplete and incorrectly tested; (2) the “internal” Nest delivery-auth endpoint is registered on the public API surface with only a shared-secret header gate and no code-enforced network restriction, contradicting the Phase 7 requirement that internal auth not be publicly exposed.

No Critical authz bypass of student media/key delivery was demonstrated against the current Nest streaming path.

---

## 2. Findings

### H1 — High — Review playlists rewrite media URLs onto student delivery paths

**Files:**  
- `apps/api/src/vod/delivery/vod-delivery.service.ts` lines 232–237 (`mediaBaseForPlaylist`)  
- Contrast: `keyUrlForSession` lines 239–249 correctly branches on `channel`  
- Weak test: `vod-delivery.integration.spec.ts` (“student channel rejects… OWNER role”) only asserts rewritten body contains `stream_0/index.m3u8`, which matches both student and review prefixes

**Issue:**  
`mediaBaseForPlaylist` always returns `/vod/delivery/sessions/{id}/media…` and never `/vod/delivery/review/sessions/…`. A review-channel master/variant playlist therefore instructs the client to fetch media from **student** routes. Those routes require `UserRole.STUDENT` + `accessMode === "student"` and will deny OWNER/INSTRUCTOR — fail-closed for privilege escalation, but **broken and mis-scoped review delivery**.

**Reproduction:**
1. Create OWNER review session for an APPROVED asset with packaged HLS.
2. Call `deliverPlaylistOrSegment({ channel: "review", relativePath: "master.m3u8", … })`.
3. Observe rewritten URI: `/vod/delivery/sessions/{sessionId}/media/stream_0/index.m3u8` (no `/review/`).
4. Key URI may correctly use `/vod/delivery/review/.../keys/...` while media URIs do not — inconsistent channel binding.
5. Follow-up GET of that media URI as OWNER on student controller → denied by role/channel policy.

**Impact:** Review delivery policy claimed in Phase 7 is not end-to-end correct; tests give false confidence. Not a student privilege escalation, but High for acceptance of the dual-channel design and for any OWNER QA of encrypted packages before Phase 8.

**Remediation (not done):** Branch `mediaBaseForPlaylist` on `channel`; assert full rewritten prefixes in tests for both channels.

---

### H2 — High — `/vod/internal/delivery-auth` exposed on the public Nest application

**Files:**  
- `apps/api/src/vod/delivery/vod-delivery.controller.ts` lines 225–275 (`VodInternalDeliveryAuthController`)  
- `apps/api/src/vod/vod.module.ts` (controller registered alongside public delivery controllers)  
- `apps/api/src/main.ts` (single public listen on `API_PORT`, default 4000)  
- Secret check: `vod-delivery.service.ts` lines 181–185  

**Issue:**  
Phase 7 required that internal authorization endpoints not be exposed publicly. Current code mounts `GET /vod/internal/delivery-auth` on the same Nest process/port as all other API routes. Protections are: `AuthGuard` + `X-Internal-Vod-Delivery-Secret` + playback token + entitlement. There is **no** loopback bind, IP allowlist, or separate internal listener in code. On success, response headers include `X-Vod-Object-Key` (storage object key layout disclosure to anyone who can satisfy the gates).

Nginx proposal (`deploy/nginx/snippets/dx-vod-delivery.PROPOSAL.conf`) describes loopback `127.0.0.1:4099`, but that is **not** enforced by the Nest implementation and **not** applied in Production.

**Reproduction:**
1. With API listening on `:4000` and `VOD_INTERNAL_DELIVERY_SECRET` set, authenticate as an entitled user.
2. `GET /vod/internal/delivery-auth` with user session, `X-Vod-Session-Token`, `X-Vod-Session-Id`, `X-Vod-Relative-Path`, and correct secret.
3. Receive `204` + `X-Vod-Object-Key: courses/…/hls/…`.
4. Omit/wrong secret → 403 (fail-closed for secret) — confirms endpoint is reachable on the public app surface whenever the secret is known or misissued.

**Impact:** Violates explicit Phase 7 exposure constraint; increases blast radius if the shared secret leaks; couples “internal” semantics to documentation rather than enforcement. Object-key disclosure alone does not currently read files without Nest/Nginx alias, but becomes dangerous if Production X-Accel is applied carelessly.

**Remediation (not done):** Remove from public router, or bind to internal interface / require mTLS / enforce source IP; never return object keys to non-Nginx callers; keep proposal `internal` locations mandatory.

---

### M1 — Medium — Playlist rewriter pass-through of URI-bearing HLS comment tags

**File:** `apps/api/src/vod/delivery/playlist-rewrite.ts` lines 54–57  

**Issue:** Any line starting with `#` that is not `#EXT-X-KEY:` is copied unchanged. Adversarial probe confirmed pass-through of:
- `#EXT-X-MEDIA:…URI="https://evil/…"`
- `#EXT-X-MAP:URI="https://evil/…"`
- `#EXT-X-SESSION-KEY:…URI="https://evil/…"`

Non-comment URI lines and standard `EXT-X-KEY` are tightly validated (absolute URLs, `://`, `..`, queries, unknown URNs rejected — verified in temp audit probes).

**Reproduction:** Feed a poisoned variant playlist containing the tags above through `rewriteHlsPlaylist`; output still contains the external URIs.

**Impact:** Requires compromised/malicious package content under `VIDEO_PACKAGE_ROOT` (or a broken packager). Worker currently aims to avoid `https://` key URIs (`ffmpeg-hls.ts`), but delivery does not defend-in-depth against URI-bearing tags.

**Mitigation / deferral:** Acceptable to defer to pre-Phase-8 hardening **if** package ingest remains trusted and OWNER accepts residual risk; otherwise reject unknown URI-bearing tags or strip non-allowlisted attributes.

---

### M2 — Medium — Full-object buffering (no streaming, no size caps)

**Files:**  
- `apps/api/src/vod/storage/local-object-storage.ts` lines 129–132 (`readFile` → full `Buffer`)  
- `apps/api/src/vod/delivery/vod-delivery.service.ts` lines 78–107  

**Issue:** Every playlist/segment is loaded entirely into memory. No max object size, no backpressure, no disconnect-aware streaming, no FD/concurrency caps specific to delivery.

**Impact:** Authenticated (or review) callers can amplify memory/FD use via concurrent large segment fetches — availability risk, not confidentiality bypass.

**Deferral:** Documented residual for Dev; must be addressed before Production-scale player traffic (Phase 8+).

---

### M3 — Medium — Integration tests bypass HTTP controllers / guards

**Evidence:** `vod-delivery.integration.spec.ts` constructs `VodDeliveryService` directly. No Nest HTTP test hits `AuthGuard`, header extraction, `@Res()` binary key responses, or routing of `VodDeliveryController`.

**Impact:** Gaps around missing `X-Vod-Session-Token`, query-token rejection at HTTP layer, and response header emission are only partially covered (helpers/unit metadata). Service-layer authz itself is well tested.

**Deferral:** Require controller/e2e tests before Phase 8 player work.

---

### M4 — Medium — IP-only rate limiting; shared numeric threshold

**File:** `apps/api/src/identity/rate-limit.stub.ts` lines 31–34, 84–126  

**Verified good:**
- Distinct buckets `vod_delivery_media` / `vod_delivery_key` (separate Redis/memory counters per IP).
- Production + `vod_*` without Redis or on Redis error → **fail-closed** (`ServiceUnavailableException`) — confirmed by `vod-delivery-rate-limit-failclosed.spec.ts`.

**Limitations:**
- Key is `zharfa:rl:{bucket}:{ip}` only — no per-user / per-session key-bucket.
- Uses global `AUTH_RATE_LIMIT` / `AUTH_RATE_WINDOW_MS` (default 30/min) for both media and keys — not key-stricter.
- `X-Forwarded-For` first hop trusted if present — spoofable without correct proxy config.
- Distributed clients can fan-out key requests below per-IP limits.

**Deferral:** Acceptable for Dev localhost; Production player must tighten (per-session key limits, trusted proxy config, lower key ceiling).

---

### M5 — Medium — Cache headers lack `Vary`; CDN assumptions undocumented at runtime

**File:** `apps/api/src/vod/delivery/vod-delivery.controller.ts` lines 33–41  

Sets `Cache-Control: private, no-store…`, `Pragma: no-cache`, `Expires: 0`. Does **not** set `Vary: Authorization, Cookie, X-Vod-Session-Token`.

**Impact:** Nest Dev path is OK if clients/proxies honor `no-store`. Misconfigured CDN ignoring `no-store` could personalize-leak. Production Nginx proposal also sets `private, no-store` but is not applied.

**Deferral:** Add `Vary` + explicit “do not CDN-cache VOD delivery” ops rule before Production.

---

### M6 — Medium — Raw key file preferred over wrappedKey without integrity cross-check

**File:** `apps/api/src/vod/delivery/vod-delivery.service.ts` lines 208–229  

If `VIDEO_KEY_ROOT` object exists and length === 16, it is returned without comparing to unwrap(`wrappedKey`). Authorization still runs; integrity of key bytes trusts filesystem.

**Impact:** Compromised package/key disk can serve attacker-chosen 16 bytes to authorized sessions (decrypt failure or malicious key), not cross-user key theft by itself.

**Deferral:** Optional HMAC/compare-to-unwrap before Phase 8 Production hardening.

---

### L1 — Low — Non-constant-time compare of internal delivery secret

`vod-delivery.service.ts` line 183: `!==` string compare.

---

### L2 — Low — Backslash normalized to slash in path allowlist

`assertSafeHlsRelativePath` replaces `\` → `/`, so `stream_0\seg_00001.ts` becomes a valid allowlisted path. Not traversal; intentional-ish normalization. Document only.

---

### L3 — Low — Dev KEK fallback string when `VOD_CONTENT_KEY_SECRET` unset

`content-key-material.ts` lines 15–26 — known Dev fallback; production empty secret fails closed on unwrap path.

---

## 3. Session and authorization assessment (verified)

| Property | Status | Notes |
|----------|--------|-------|
| Authenticated actor (`AuthGuard`) on delivery controllers | Verified in code | Controllers `@UseGuards(AuthGuard, RateLimitStubGuard)` |
| Playback token required (header) | Verified | `extractVodSessionToken`; query not read |
| Token hash / ownership / ACTIVE / expiry / revoke | Verified | `PlaybackSessionService.loadAndVerifyToken` |
| Session bound to user, course, lesson, asset, version | Verified | Delivery authz requires all fields; object keys from session ctx only |
| Entitlement revalidated every request | Verified | `assertCanPlay` in delivery authz; again via `ContentKeyAuthz` for keys |
| Refund / unpublished / demoted asset deny after session create | Verified by integration tests | See §6 |
| Client cannot swap asset/version via path | Verified | Path allowlist only; IDs from session DB row |
| Client keyId must match session-scoped non-revoked key | Verified | `ContentKeyAuthz` + `ctx.keyId` equality |

No Critical IDOR demonstrated on Nest streaming path.

---

## 4. Student / Review isolation

| Combination | Result |
|-------------|--------|
| STUDENT + student channel + student entitlement | Allow (intended) |
| STUDENT + READY_FOR_REVIEW | Deny (entitlement) |
| OWNER + student channel | Deny (role) — tested |
| OWNER + review channel | Authz allow; **playlist media URLs wrong (H1)** |
| INSTRUCTOR + review without assignment | Deny (entitlement) |
| STUDENT + review channel | Deny (role) |

READY_FOR_REVIEW does not become student-deliverable through student routes. Review authorization is not a student entitlement bypass. **Review media URL rewriting is still High-defective (H1).**

---

## 5. Key security

| Check | Status |
|-------|--------|
| Exactly 16-byte body | Verified (service + integration decrypt test) |
| No JSON/`wrappedKey` in body | Verified |
| No key bytes in authz JSON API | Phase 6 path still `keyMaterialIncluded: false` |
| Logs of raw key | No delivery logging of key bytes found; storage logs objectKey + size only |
| Revoked/mismatched key | Denied (integration) |
| Entitlement revoke then key fetch | Denied (refund/unpublished/asset demote cases) |
| `VOD_CONTENT_KEY_SECRET` missing in production on unwrap | Fail-closed (`null` → 503); storage hit can still serve file without unwrap |
| Exception filters dumping Buffer | No custom exception filter found that stringifies key bodies |

---

## 6. HLS / path security (adversarial)

**Verified rejects (URI lines / KEY):** absolute `https://`, protocol-relative `//`, `..`, query strings, non-allowlisted extensions, `METHOD=NONE` / `SAMPLE-AES`, foreign URNs, mismatched keyId.

**Verified path allowlist rejects:** `../`, `%2e%2e` (charset), null bytes, arbitrary filenames, wrong extensions.

**Verified defect:** URI-bearing `#EXT-X-*` comment tags pass through (M1).

**Verified defect:** Review media base hardcoded to student prefix (H1).

Temporary audit probes were executed then **deleted**; no lasting code changes from probes.

---

## 7. Storage and Nginx bypass

### Verified current Dev behavior

- Delivery reads only via `ObjectStorageAdapter` / `LocalObjectStorage` under env roots (default `.data/vod/…` or test temp dirs).
- Existing Production-oriented `deploy/nginx/dxcode.conf` proxies API/web; **no** alias of `VIDEO_*_ROOT`; static locations are `_next/static`, artwork, etc.
- Phase 7 Nest path: no package bytes without passing delivery authz (service tests).
- Keys are not served by static Nginx in current applied configs.

### Proposed Production behavior (unverified / not applied)

- File: `deploy/nginx/snippets/dx-vod-delivery.PROPOSAL.conf` — comment-only proposal.
- Intended: `auth_request` → Nest decision → internal alias of package root; keys Nest-only.
- **Bypass risks if naively applied:** forgetting `internal` on package alias; publicly proxying `/vod/internal/delivery-auth` (already public in Nest today — H2); trusting `X-Vod-Object-Key` without binding to auth_request result; aliasing `VIDEO_KEY_ROOT`.
- Proposal text places a confusing `internal;` comment inside the public location sketch — operator hazard.

**Distinction:** Dev security today = Nest streaming + private FS roots. Production Nginx offload = **unverified** and must not be treated as shipped.

---

## 8. Rate limit and cache

See M4 / M5. Production fail-closed for `vod_*` without Redis: **verified**. IP-only limiting: **insufficient** against distributed key scraping once a player exists; document as operational limit.

---

## 9. Streaming / resource exhaustion

Assessment only (no refactor):

- `storage.get` → full `Buffer` for playlists and segments (M2).
- Playlist rewrite holds full UTF-8 string in memory; no max size.
- No explicit client-abort handling on delivery responses.
- Storage read failures map to generic 404/503 — safe, non-leaky.

---

## 10. Tests executed and exact results

### Commands

```bash
cd apps/api && pnpm exec vitest run src/vod/delivery --reporter=verbose
# → Test Files 5 passed | Tests 28 passed (28)

cd apps/api && pnpm exec vitest run src/vod/session src/vod/entitlement src/vod/storage --reporter=dot
# → Test Files 5 passed | Tests 26 passed (26)
```

### Phase 7 delivery suite (28) — all pass

Includes authorized playlist/segment/key, E2E decrypt, cross-user/session, expired/revoked, refund, unpublished lesson/course, asset demotion, wrong keyId, path traversal, invalid auth, student/review role split (partial — see H1), storage root non-public, internal secret gate, rate-limit metadata + production fail-closed.

### Adjacent (26) — all pass

Session crypto/integration/rate-limit metadata, entitlement remediation unit matrix, object storage local/minio fail-closed.

### Coverage honesty

- **Exercised:** real `VodDeliveryService` + DB + LocalObjectStorage + entitlement/session/key authz services.
- **Not exercised as HTTP:** controllers, `AuthGuard` wiring, binary response headers on the wire, Nest routing.
- Adversarial rewrite/path probes confirmed M1 + H1; temporary file removed afterward.

---

## 11. Verified Dev security properties

1. Student media/key delivery requires live user session + playback token + ACTIVE non-expired session ownership.  
2. Entitlement is re-checked on every delivery/key request (refund / unpublish / demote deny).  
3. Object keys are derived from server-side session bindings, not client asset IDs.  
4. HLS relative path allowlist blocks traversal and arbitrary files for request paths.  
5. Standard playlist URI lines and `EXT-X-KEY` URN rewriting are strict; raw key response is 16 bytes with no-store.  
6. `VIDEO_*_ROOT` not mapped in applied Nginx site config; LocalObjectStorage confines keys under roots.  
7. MinIO remains fail-closed via storage factory (adjacent tests).  
8. Production Redis absence fails closed for `vod_*` buckets.

---

## 12. Unverified Production assumptions

1. HTTPS-only enforcement at edge.  
2. Nginx `auth_request` + internal alias correctly applied (proposal only).  
3. `VOD_INTERNAL_DELIVERY_SECRET` / `VOD_CONTENT_KEY_SECRET` / Redis operationally set.  
4. Trusted proxy config for `X-Forwarded-For` rate limits.  
5. CDN/proxy never caches delivery responses despite `no-store`.  
6. Package integrity against malicious HLS tags (M1).  
7. Load behavior under concurrent large segment buffering (M2).

---

## 13. Required remediation before Phase 8

**Must fix (acceptance blockers):**

1. **H1** — Channel-correct media URL rewriting for review; strengthen tests to assert full prefixes.  
2. **H2** — Stop exposing `/vod/internal/delivery-auth` on the public API surface (or equivalently enforce non-public reachability in code + deploy design).

**Should fix or explicitly OWNER-defer with written acceptance:**

3. **M1** — Harden playlist rewrite against URI-bearing tags.  
4. **M3** — Add HTTP-level delivery tests (headers, guards, binary key).  
5. **M4/M5** — Per-session key rate limits + `Vary` / CDN policy.  
6. **M2/M6** — Streaming/size limits and optional key integrity check — before Production player scale.

---

## 14. Scope confirmation

This audit:

- Did **not** apply Production migrations, deploy, DNS, or Nginx Production changes.  
- Did **not** activate MinIO, implement Player/Phase 8, migrate lessons, or change `activeVideoAssetId` / `playbackProvider` / SpotPlayer / SITE_PROGRESSIVE inventory.  
- Did **not** implement remediation fixes.  
- Created only this report; removed temporary adversarial spec after probing.  
- **STOP** — awaiting OWNER decision; Phase 8 not started.

---

## 15. Acceptance rule application

| Rule | Result |
|------|--------|
| Any Critical or High → not accepted | **Triggered (H1, H2)** |
| Mediums need mitigation or deferral | Listed in §2 / §13 |
| Do not start Phase 8 | Confirmed |

**Final:** Phase 7 **FAIL** independent acceptance. Re-audit after H1/H2 remediation (and OWNER disposition of Mediums) before Player / Phase 8 authorization.
