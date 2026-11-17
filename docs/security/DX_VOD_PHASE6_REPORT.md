# DX VOD — Phase 6 report (Playback Authorization & Session Management)

**Date:** 2026-11-16  
**Authorized scope:** Entitlement validation, playback sessions, internal content-key authorization foundation.  
**Out of scope (not done):** Public key delivery, HLS/media delivery, nginx secure_link, player/UI, legacy lesson migration, production migrate/deploy/DNS.

---

## Verdict

Phase 6 implemented the authorized session/authz scope, then required a **security remediation** (asset gate, paid-order binding, rate-limit honesty, IP HMAC). See **`DX_VOD_PHASE6_REMEDIATION_REPORT.md`** for the acceptance gate. **Do not start Phase 7 until OWNER accepts the remediation report.**

---

## 1. Authorization architecture & entitlement rules

```
Client (authed)
  POST /vod/playback-sessions { courseId, lessonId, videoAssetId }
        │
        ▼
VodEntitlementService.assertCanPlay  (DB only — never trust client claims)
        │
        ▼
PlaybackSessionService.createSession
  • opaque sessionToken (shown once)
  • tokenHash = SHA-256(token) stored
  • concurrent cap via VideoSecuritySetting + pg_advisory_xact_lock(user)
        │
        ▼
POST /vod/playback-sessions/:id/validate|revoke  (token required)
POST /vod/content-key-authorization              (authorized:true only; no key material)
```

### Student rules
| Offer | Rule |
|-------|------|
| FREE | Enrollment required |
| PAID | ≥1 `Order` with `status=PAID` (REFUNDED/PENDING alone → deny) |
| Course | Must be `PUBLISHED` |
| Lesson | Must be `PUBLISHED` |
| Asset | `READY_FOR_REVIEW` \| `APPROVED` \| `PUBLISHED`; same `courseId`; `lessonId` match if set |
| SpotPlayer-protected paid full lesson | Deny DX path (SpotPlayer remains the delivery) |

### Admin (explicit)
| Role | Rule |
|------|------|
| OWNER | Allowed for review/admin session creation |
| INSTRUCTOR | Active profile + `CourseInstructor` assignment |

**SpotPlayer / SITE_PROGRESSIVE** keep existing `PlaybackAuthzService` behavior unchanged.

---

## 2. Session lifecycle & revocation

| Step | Behavior |
|------|----------|
| Create | Entitlement → expire stale → enforce concurrent cap → insert `ACTIVE` |
| Token | `vodsess_` + 32 random bytes (base64url); **only hash stored** |
| Validate | Must present `sessionId` + `sessionToken`; user must own session; updates `lastSeenAt` |
| Revoke | Sets `REVOKED` + `revokedAt` |
| Expire | `expiresAt` from `VideoSecuritySetting.playbackTokenTtlSeconds` (default 120s) |
| Fixation/replay | Session ID alone insufficient; wrong token → unauthorized; revoked/expired rejected |

Privacy: `ipHash` = SHA-256 of IP (no raw IP). UA/device label truncated.

---

## 3. Concurrent-session policy

- Source: `VideoSecuritySetting.maxConcurrentSessions` (default **2**).
- Per-user advisory transaction lock prevents race double-create.
- If at cap: **revoke oldest ACTIVE**, then create (documented policy).
- Integration test: parallel creates with `max=1` → exactly **1** ACTIVE remains.

---

## 4. Internal key authorization design

`ContentKeyAuthzService.authorize`:
1. Resolve `keyId` → `VideoContentKey` (reject revoked/missing)
2. Validate playback session (token + ownership + not expired)
3. Require `session.videoAssetId === contentKey.videoAssetId`
4. Require version match when both sides set
5. **Re-run entitlement**
6. Return `{ authorized: true, keyId, videoAssetId, versionId, sessionId, keyMaterialIncluded: false }`

**No raw/wrapped keys.** Endpoint `/vod/content-key-authorization` is for Phase 7 readiness checks only — not key delivery. AES-128 remains encryption, **not DRM**.

### KEK / recovery note
Worker wrap now prefers **`VOD_CONTENT_KEY_SECRET`** (independent of `SESSION_SECRET`).  
Production must set it; rotating it makes historical `wrappedKey` rows unrecoverable without re-wrap. Dev may fall back to SESSION_SECRET / local string when `NODE_ENV !== production`.

---

## 5. Schema / migration

**Additive only:** `packages/database/prisma/migrations/20261116190000_dx_vod_phase6_playback_sessions/`

| Column | Purpose |
|--------|---------|
| `tokenHash` | Unique SHA-256 of session secret (NOT NULL) |
| `assetVersionId` | Bind to packaged version |
| `ipHash` | Privacy-conscious IP fingerprint |

Index: `PlaybackSession_courseId_status_idx`.  
Applied on **dev** via `migrate deploy`. No reset. No rewrite of historical migrations. See also `MIGRATION_HISTORY_DEV_NOTE.md` before any Production plan.

---

## 6. Tests (exact counts)

| Suite | Result |
|-------|--------|
| `@zharfa/api` vitest (full) | **179 passed** / 47 files |
| `@zharfa/api` typecheck | OK |
| `@zharfa/worker` vitest | **17 passed** (KEK preference still green) |

DB integration (`playback-session.integration.spec.ts`) covers:
- FREE + PAID entitlement
- Unpaid / refunded deny
- Draft lesson hide
- Cross-user session deny
- Wrong token / revoke / expire
- Concurrent race (`max=1`)
- KeyId match / mismatch / no key material in JSON
- No mutation of `playbackProvider` / `activeVideoAssetId`

Unit: entitlement matrix, crypto, rate-limit metadata on controller.

---

## 7. Confirmations

- **No public key delivery** of AES content keys.
- **No HLS playlist/segment delivery** endpoints.
- **No nginx** secure_link/auth_request changes.
- **No player/UI**.
- **No auto-migration** of 102 progressive lessons.
- **No** automatic `activeVideoAssetId` / `playbackProvider` changes.
- MinIO remains fail-closed.
- Session tokens / keys are not logged.

---

## 8. Remaining risks

1. Sessions authorize future delivery only — packages still not served.
2. Concurrent policy revokes oldest (may surprise multi-device users).
3. Rate limits use existing stub (Redis or in-memory; multi-instance memory is not cluster-safe).
4. `content-key-authorization` is authenticated but must never be mistaken for key download.
5. Production migrate still unauthorized; review migration history note.
6. Upload memory buffering (Phase 3) and OWNER `/media` progressive remain separate risks.

---

## 9. Gate to Phase 7

**STOP.** Phase 7 (secure delivery of playlists/segments/keys to entitled sessions) requires separate OWNER approval.
