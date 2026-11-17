# DX VOD — Phase 7.3 Independent Re-Audit

**Date:** 2026-11-16  
**Mode:** Strict audit-only (no remediation implemented)  
**Environment:** Development  
**Inputs inspected:** Live code under `apps/api/src/vod/delivery/`, `vod.module.ts`, rate-limit/session/entitlement/storage, Nginx proposal, test suites, working tree  
**Temp probes:** Created then deleted (`_reaudit_temp.spec.ts`)

---

## 1. Executive verdict

# **CONDITIONAL PASS**

**No Critical or High findings remain.** H1 and H2 are independently verified as fixed. M1 is hardened against URI-bearing HLS tag injection with one Low residual parser weakness. M2/M4/M5/M6 remain deferred and are dispositioned below.

Verdict is **not unconditional PASS** because acceptance criterion for M3 requires HTTP coverage that *genuinely exercises Nest guards*, and the current `vod-delivery.http.spec.ts` **overrides `AuthGuard` and mocks `VodDeliveryService`**. Controllers and routing are real; authorization/entitlement on the HTTP path are not. That is missing required acceptance evidence under the Phase 7.3 brief.

**Phase 7 Dev acceptance recommendation:** OWNER may accept Phase 7 for Development **conditionally**, provided they explicitly accept the M3 residual (or require a follow-up HTTP e2e with real `AuthGuard` + real delivery service before Phase 8). Phase 8 / Player must not start without separate OWNER authorization.

---

## 2. H1 — Channel-aware playlist rewriting — **FIXED**

### Code

| Location | Behavior |
|----------|----------|
| `vod-delivery.service.ts` 202–209 | `deliveryMediaPrefix(channel)` → student vs `/vod/delivery/review/...` |
| `vod-delivery.service.ts` 211–220 | `mediaBaseForPlaylist(sessionId, rel, channel)` uses channel |
| `vod-delivery.service.ts` 222–232 | `keyUrlForSession` channel-branched (unchanged correct path) |
| `vod-delivery.service.ts` 89–98 | Passes `input.channel` into both helpers before rewrite |
| Controllers | Student routes hardcode `channel: "student"`; review routes hardcode `"review"` (e.g. controller lines 60, 105, 151, 195, 217) |

Channel is **not** taken from playlist body. Client-controlled playlist refs only supply allowlisted relative media names; prefixes come from server channel.

### Evidence

- Integration (`vod-delivery.integration.spec.ts`): student master/variant assert full `/vod/delivery/sessions/{id}/media|keys/...` and **not** `/review/`; OWNER review asserts full `/vod/delivery/review/sessions/{id}/media|keys/...` and **not** student `/vod/delivery/sessions/{id}/`.
- HTTP: asserts controller passes `channel: "student"` / `"review"` into service (mocked body).
- Temp rewrite probe: student rewrite contains no `/review/`; review rewrite contains no `/vod/delivery/sessions/s1/` student prefix.

### Reproduction (positive)

1. Deliver master + variant with `channel: "review"`.  
2. Assert every media/key URI starts with `/vod/delivery/review/sessions/{sessionId}/`.  
3. Assert absence of `/vod/delivery/sessions/{sessionId}/` (non-review) prefixes.

**Status:** Closed. No High residual.

---

## 3. H2 — Internal endpoint removal — **FIXED**

### Codebase search (`apps/api`, `*.ts`)

| Symbol | Result |
|--------|--------|
| `VodInternalDeliveryAuthController` | **Absent** (not in module or controller file) |
| `authorizeForNginx` | **Absent** as implementation; only mentioned in a test asserting `undefined` |
| `X-Vod-Object-Key` | **Absent** in API source |
| `VOD_INTERNAL_DELIVERY_SECRET` | **Absent** in API source |
| `/vod/internal/delivery-auth` | Only as HTTP test expectation of **404** |

`vod.module.ts` controllers: `PlaybackSessionController`, `VodDeliveryController`, `VodReviewDeliveryController` only (lines 17–21).

### HTTP

`vod-delivery.http.spec.ts` → `GET /vod/internal/delivery-auth` → **404** on Nest app with delivery controllers only.

### Nginx proposal

`deploy/nginx/snippets/dx-vod-delivery.PROPOSAL.conf` documents removal (lines 7–14) and keeps **commented** future loopback sketches. It does **not** apply config and warns not to re-add on the public API port. Residual ops risk if someone uncommented without a dedicated listener — documentation only, not a live High.

**Status:** Closed for current Nest Dev surface.

---

## 4. M1 — HLS parser hardening — **FIXED** (Low residual)

### Implementation

`playlist-rewrite.ts` 54–61: non-`EXT-X-KEY` comment lines with `\bURI\s*=` or `://` → `BadRequestException` (fail closed; no partial emit of that playlist).

URI lines: absolute, protocol-relative, `..`, `?` rejected (`normalizePlaylistRef`).

Safe tags without URI (`EXTM3U`, `EXT-X-VERSION`, `EXTINF`, `EXT-X-ENDLIST`) still allowed (unit tests).

### Adversarial probes (temp, then removed)

Rejected: `EXT-X-MEDIA` / `MAP` / `SESSION-KEY` / unknown URI tags, `https://` comments, absolute/proto-rel/query URI lines, encoded path oddities via path allowlist.

### Residual weakness (Low)

`EXT-X-KEY` regex is not end-anchored. A line such as:

`#EXT-X-KEY:METHOD=AES-128,URI="urn:zharfa:vod-key:{id}",KEYFORMAT="identity"`

**matches** and is rewritten to the controlled key URL (trailing attrs dropped). This is **not** an open redirect (URI replaced), but unexpected attributes are not fail-closed. Prefer `$`-anchored / allowlisted KEY attrs before Production player hardening.

`URI=` / `://` checks are sufficient for the URI-bearing tag classes named in the brief for current packager output; they are not a full HLS grammar.

**Status:** Meets M1 remediation intent. Low residual documented — not High.

---

## 5. M3 — HTTP-level coverage — **PARTIAL** (acceptance caveat)

### What is real

| Aspect | Real? |
|--------|-------|
| Nest controllers | Yes |
| Express routing via Nest | Yes |
| `extractVodSessionToken` / missing vod token → 401 | Yes |
| Missing user session header → 401 (via stub) | Yes (stub mimics presence check) |
| Student vs review channel argument | Yes |
| Binary 16-byte key + `Cache-Control` | Yes (service mocked) |
| Internal route 404 | Yes |
| Playlist `no-store` / content-type headers | Yes |

### What is **not** genuine

| Aspect | Gap |
|--------|-----|
| Real `AuthGuard` / `SessionService` | **Overridden** (`http.spec.ts` 70–71, 39–63) |
| Real `RateLimitStubGuard` | Overridden always-allow |
| Real `VodDeliveryService` authz/entitlement/storage | **Mocked** |
| Invalid playback token over HTTP | **Not tested** (service integration covers invalid token) |
| Segment HTTP response | **Not tested** at HTTP layer |
| HTTP rewrite body for review (channel correctness of URLs) | Mock returns canned body; rewrite proven at service layer |

### Assessment vs acceptance criterion

> “M3 HTTP coverage genuinely exercises Nest controllers and **guards**.”

Controllers: **yes**. Guards: **no** (stubs). Therefore required evidence for unconditional PASS is **incomplete**.

**Finding M3-R (Medium — test integrity / acceptance evidence):** HTTP suite does not exercise real authorization. Does not reintroduce H1/H2 product defects.

**Disposition:** Acceptable to OWNER as Dev conditional acceptance **or** must strengthen before Phase 8 (recommended: real AuthGuard + real delivery service smoke for playlist/key/segment).

---

## 6. Regression and scope

### Commands and results

```text
cd apps/api && pnpm exec vitest run src/vod/delivery
→ Test Files 6 passed | Tests 36 passed (36)

cd apps/api && pnpm exec vitest run src/vod/session src/vod/entitlement src/vod/storage
→ Test Files 5 passed | Tests 26 passed (26)

cd apps/api && pnpm exec tsc -p tsconfig.json --noEmit
→ exit 0
```

Temp re-audit file removed; clean delivery suite green.

### Scope verification

| Check | Result |
|-------|--------|
| Phase 8 / player UI (`hls.js`, `video.js`, DxVodPlayer) in vod/web | **Not found** as Phase 8 work |
| SpotPlayer removal/alter as part of this remediation | SpotPlayer components remain; entitlement still defers to SpotPlayer paths |
| Lesson migration / `activeVideoAssetId` / `playbackProvider` flips | Integration asserts no flip; delivery fixtures use `SITE_PROGRESSIVE` without mutating lessons |
| Production Nginx apply | Proposal only; not applied |
| Production migrations for this remediation | None in remediation scope (schema unchanged for 7.1/7.2) |
| MinIO activation | Still fail-closed (storage suite) |
| Code modified during this re-audit | **No** (temp file deleted) |

Working tree contains broader pre-existing DX VOD / product work under `apps/api/src/vod/` (untracked) and other apps — **no evidence Phase 8 player was started in this remediation**.

---

## 7. Deferred findings disposition (unchanged code)

| ID | Status in code | Classification | Reasoning |
|----|----------------|----------------|-----------|
| **M2** Full-buffer `storage.get` / no size limits | Still present (`local-object-storage.ts` `readFile`; delivery loads full Buffer) | **Must fix before Production**; **acceptable Development limitation**; not a Phase 8 UI blocker if Dev traffic is lab-only | Availability/DoS under concurrent large segments; needs deliberate streaming design (OWNER deferred) |
| **M4** IP-only rate limit; shared `AUTH_RATE_LIMIT` | Still present (`rate-limit.stub.ts`) | **Must fix before Production**; **acceptable Development limitation** | Insufficient against distributed key scraping once a public player exists; Redis fail-closed for `vod_*` in production remains good |
| **M5** No `Vary`; CDN policy | `applyDeliveryHeaders` still sets no-store without `Vary` | **Must fix before Production**; **acceptable Development limitation** | Local Nest `no-store` OK for Dev; Production edge/CDN needs `Vary` + explicit no-cache policy |
| **M6** Key file preferred over unwrap without integrity compare | Still present (`loadRawKeyBytes`) | **Must fix before Production** (or formal risk accept); **acceptable Development limitation** | Authz still required; integrity assumes trusted `VIDEO_KEY_ROOT` |

None of M2/M4/M5/M6 are silently resolved. **None are Critical/High for current Dev Nest path** given lab-scale use and prior OWNER deferrals.

**Before Phase 8 (player):** Strengthen M3 HTTP e2e (real AuthGuard) recommended; M2 not required solely to start player integration in Dev if OWNER accepts lab limits. **Before Production:** M2, M4, M5, M6 required (or written risk acceptance).

---

## 8. Remaining findings summary

| ID | Severity | Title | Blocks unconditional PASS? |
|----|----------|-------|----------------------------|
| M3-R | Medium | HTTP tests stub AuthGuard / mock delivery service | Yes (acceptance evidence) |
| M1-L | Low | `EXT-X-KEY` regex not end-anchored (trailing attrs dropped) | No |
| M2/M4/M5/M6 | Medium (deferred) | As dispositioned in §7 | No for Dev conditional accept |

No Critical. No High.

---

## 9. Final Phase 7 acceptance recommendation

1. **H1 / H2:** Accept as remediated.  
2. **M1:** Accept as remediated; optional Low cleanup later.  
3. **M3:** Do **not** treat as fully closed against the “genuine guards” criterion; either:
   - OWNER **explicitly accepts** stubbed-guard HTTP coverage for Dev, **or**
   - Require a short follow-up e2e before Phase 8.  
4. **M2/M4/M5/M6:** Remain deferred per §7.  
5. **Phase 8 / Player:** **Not started. Do not start** until OWNER issues a separate authorization after accepting this conditional Phase 7 result.

### Suggested OWNER decision text

> Phase 7 Development: **CONDITIONAL PASS** — H1/H2 closed; M1 closed with Low residual; M3 residual accepted for Dev / scheduled before Phase 8; M2/M4/M5/M6 deferred to Production gate.

---

## 10. Explicit statements

- This re-audit **did not** modify application code (except temporary probes that were removed).  
- **No** Production deployment, Nginx apply, schema/migration changes, MinIO activation, SpotPlayer changes, or lesson migration occurred as part of 7.3.  
- **Phase 8 was not started.**  
- **STOP** — awaiting OWNER decision.
