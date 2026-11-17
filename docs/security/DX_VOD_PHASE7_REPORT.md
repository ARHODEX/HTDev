# DX VOD — Phase 7 Report: Secure Media & Key Delivery

**Date:** 2026-11-16  
**Status:** Complete for Development. **Awaiting OWNER acceptance.**  
**Scope:** Secure delivery of encrypted HLS playlists, segments, and AES-128 content keys to authorized playback sessions.  
**STOP:** Player UI / Phase 8 not started.

---

## Verdict

Phase 7 delivers Nest-authorized playlist rewrite, segment streaming, and raw 16-byte key delivery with full session + entitlement revalidation on every request. Student-facing and review delivery are separated. Nginx `auth_request` is documented as a proposal only (not applied to Production). Integration suite includes end-to-end segment decryption.

---

## 1. Delivery architecture & request flow

```
Client (future player)
  │  Authorization: session cookie / Bearer (user)
  │  X-Vod-Session-Token: vodsess_… (playback; never in query for keys)
  ▼
Nest AuthGuard + RateLimitStubGuard (vod_delivery_*)
  ▼
VodDeliveryAuthzService
  • requireValidSession (ownership, hash, ACTIVE, not expired/revoked)
  • channel policy (student vs review)
  • entitlement.assertCanPlay (re-run every request)
  • bind courseId/lessonId/assetId/assetVersionId + version number
  ▼
┌─ Playlist (.m3u8) ─ read package object → response-time rewrite → no-store
├─ Segment (.ts)    ─ read package object → stream bytes → no-store
└─ Key              ─ ContentKeyAuthz + channel → raw 16 bytes → no-store
```

**Storage:** `VIDEO_PACKAGE_ROOT` / `VIDEO_KEY_ROOT` / `VIDEO_MASTER_ROOT` via `ObjectStorageAdapter` only. No public/static mapping.

**Dev default:** Nest streams bytes after authz.  
**Prod-oriented path (documented, not applied):** Nginx `auth_request` → Nest `/vod/internal/delivery-auth` (loopback + shared secret) → `X-Accel-Redirect` / internal alias into package root. Keys never aliased from disk.

---

## 2. Exact authorization checks

### Common (playlist, segment, key)

| Check | Behavior |
|-------|----------|
| User session (`AuthGuard`) | Required |
| `X-Vod-Session-Token` | Required header; query tokens rejected by design |
| Playback session ownership | `session.userId === actor.userId` |
| Token hash | SHA-256 match; invalid → 401 |
| Status | `ACTIVE`; revoked/expired → 403 |
| Bound IDs | `courseId`, `lessonId`, `videoAssetId`, `assetVersionId` all present |
| Entitlement revalidation | Full `assertCanPlay` on every request (not creation-time only) |
| Version bind | Session version row must belong to session asset; drift vs entitled latest → deny |
| Path | Allowlist only: `master.m3u8`, `stream_N/index.m3u8`, `stream_N/seg_N.ts` |

### Student channel (`/vod/delivery/sessions/...`)

- Actor role must be `STUDENT`
- `accessMode` must be `student`
- Asset must remain `APPROVED` \| `PUBLISHED`
- Course/lesson must remain published
- Paid/free entitlement re-checked (refund → deny)
- OWNER/INSTRUCTOR review sessions **denied** on this channel

### Review channel (`/vod/delivery/review/sessions/...`)

- Actor `OWNER` or `INSTRUCTOR`
- `accessMode` `owner_review` \| `instructor_review`
- Explicit separate routes + tests (not a student bypass)

### Key-specific

- `ContentKeyAuthzService.authorize` (key exists, not revoked, asset/version match session)
- Re-run delivery channel authz
- `keyId` must match non-revoked key for session’s asset+version
- Response: **exactly 16 raw bytes** — never `wrappedKey`, never JSON
- Headers: `Cache-Control: private, no-store, no-cache, must-revalidate, max-age=0`, `Pragma: no-cache`, `X-Content-Type-Options: nosniff`

### Rejected

Cross-user, cross-session, expired/revoked sessions, refund after create, unpublished lesson/course after create, asset demoted from approved, wrong `keyId`/version, path traversal, arbitrary filenames, missing/invalid tokens, student-channel review delivery.

---

## 3. Playlist URI rewriting

Stored packages keep `URI="urn:zharfa:vod-key:{keyId}"` (metadata).  
At response time (`rewriteHlsPlaylist`):

- Key → `/vod/delivery/sessions/{sessionId}/keys/{keyId}` (or `/vod/delivery/review/...`)
- Segments / variant refs → session-scoped `/media/...` paths
- Preserves `METHOD=AES-128` and `IV=0x…`
- Rejects unknown URNs, mismatched `keyId`, traversal, absolute/`://` refs
- Does **not** mutate on-disk packages

---

## 4. Key endpoint behavior

| Item | Value |
|------|--------|
| Student | `GET /vod/delivery/sessions/:sessionId/keys/:keyId` |
| Review | `GET /vod/delivery/review/sessions/:sessionId/keys/:keyId` |
| Auth | User session + `X-Vod-Session-Token` |
| Rate limit | `vod_delivery_key` (production fail-closed without Redis) |
| Body | Raw AES-128 key (16 bytes), `application/octet-stream` |
| Source | Prefer `VIDEO_KEY_ROOT` object; unwrap `wrappedKey` only as fallback |
| Logging | No raw key bytes or tokens logged |

HTTPS-only assumption for Production deploy (documented; not enforced in local HTTP dev).

---

## 5. Nginx proposal & bypass analysis

**File:** `deploy/nginx/snippets/dx-vod-delivery.PROPOSAL.conf`  
**Applied to Production:** **No.**

| Attack | Mitigation |
|--------|------------|
| Direct package/key filesystem URL | Roots not in public aliases; Nest-only in Phase 7 |
| Hit `/__vod_pkg/` | `internal` only (proposal) |
| Skip `auth_request` | No fallback static location for packages |
| Alias `VIDEO_KEY_ROOT` | Forbidden — keys Nest-only |
| Public `/vod/internal/delivery-auth` | Loopback server + `VOD_INTERNAL_DELIVERY_SECRET` |
| Cache personalized media | `private, no-store` on playlists/segments/keys |

---

## 6. Environment variables

| Variable | Role |
|----------|------|
| `VIDEO_MASTER_ROOT` | Private masters (unchanged) |
| `VIDEO_PACKAGE_ROOT` | Private HLS packages |
| `VIDEO_KEY_ROOT` | Private raw AES key objects |
| `VOD_CONTENT_KEY_SECRET` | KEK for unwrap fallback (required in production) |
| `VOD_INTERNAL_DELIVERY_SECRET` | Shared secret for Nginx↔Nest internal auth |
| `REDIS_URL` | Required for `vod_*` rate limits in production (fail-closed) |
| `VIDEO_STORAGE_BACKEND` | Stay `local`; MinIO fail-closed |

---

## 7. Security integration test results

Command: `pnpm exec vitest run src/vod/delivery` (apps/api)

| Suite | Tests | Result |
|-------|------:|--------|
| `playlist-rewrite.spec.ts` | 4 | pass |
| `delivery-path.spec.ts` | 4 | pass |
| `vod-delivery.rate-limit.spec.ts` | 1 | pass |
| `vod-delivery-rate-limit-failclosed.spec.ts` | 2 | pass |
| `vod-delivery.integration.spec.ts` | 17 | pass |
| **Total** | **28** | **28 passed** |

Integration coverage includes:

1. Authorized master playlist  
2. Authorized variant + segment  
3. Authorized key + **E2E decrypt** (ciphertext → plaintext MPEG-TS sync `0x47`)  
4. Cross-user denial  
5. Cross-session denial  
6. Expired session denial  
7. Revoked session denial  
8. Refund after session  
9. Lesson unpublished after session  
10. Course unpublished after session  
11. Asset approval revoked after session  
12. Wrong keyId / revoked key  
13. Path traversal / arbitrary paths  
14. Missing/invalid authorization  
15. No public storage root exposure  
16. Cache-Control no-store on key/media  
17. Redis fail-closed for `vod_delivery_key` in production  
18. Student channel denies OWNER review; review channel succeeds  

---

## 8. Evidence: no public storage access

- Package/key/master roots set to temp dirs under OS tmp in tests — never under `apps/web/public`.
- Object keys are opaque relative paths (`courses/.../hls/...`), not HTTP URLs.
- Delivery responses never include filesystem absolute paths.
- Nginx proposal forbids public aliases of `VIDEO_*_ROOT`.
- Existing LocalObjectStorage symlink/escape protections retained.

---

## 9. Evidence: end-to-end decryption

Integration test encrypts a synthetic TS payload with AES-128-CBC + PKCS7, stores ciphertext under package root, stores raw key under key root, creates a student playback session, fetches key + segment through `VodDeliveryService`, decrypts with delivered key + playlist IV, asserts byte-equality with plaintext and sync byte `0x47`.

---

## 10. Preserve existing systems

- SpotPlayer unchanged  
- Legacy `SITE_PROGRESSIVE` lessons unchanged  
- No automatic lesson migration / `activeVideoAssetId` / `playbackProvider` changes  
- Unapproved DX_VOD assets remain blocked for students  
- MinIO remains fail-closed  
- No Production migrate/deploy/DNS/Nginx apply  

---

## 11. Remaining risks & operational requirements

1. **AES-128 is not DRM.** An authorized client that receives the key can recover media offline. Documented limitation from Phase 5 — unchanged.  
2. **Production must** set `VOD_CONTENT_KEY_SECRET`, `VOD_INTERNAL_DELIVERY_SECRET`, Redis for `vod_*` buckets, and HTTPS.  
3. **Nginx proposal** must be reviewed before any Production cutover; Phase 7 Nest streaming is the supported Dev path.  
4. **Player / cookie binding for HLS clients** is Phase 8 — header-only tokens work for API tests; browsers need a documented cookie or MSE strategy later.  
5. **Version drift:** if a newer asset version appears while a session still points at the prior version, delivery denies (fail-closed). Ops may need session recreate after publish of a new version.  
6. **Rate limits** are IP-bucketed via existing stub; tune `AUTH_RATE_LIMIT` / window for key endpoints under load.

---

## 12. Primary code touchpoints

| Path | Role |
|------|------|
| `apps/api/src/vod/delivery/*` | Authz, rewrite, service, controllers, tests |
| `apps/api/src/vod/vod.module.ts` | Registers delivery controllers/providers |
| `deploy/nginx/snippets/dx-vod-delivery.PROPOSAL.conf` | Nginx proposal (not applied) |

---

## Completion gate

- [x] Delivery architecture + request flow  
- [x] Exact authz for playlist / segment / key  
- [x] Key endpoint behavior + no-store headers  
- [x] Nginx proposal + bypass analysis  
- [x] Security integration tests — **28/28 passed**  
- [x] Evidence: no public storage access  
- [x] Evidence: E2E decrypt  
- [x] Remaining risks documented  
- [x] **STOP before Player / Phase 8**
