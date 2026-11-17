# DX VOD — Phase 8.1 Implementation

**Date:** 2026-11-16  
**Scope:** Playback API Integration & Secure Next.js BFF  
**Environment:** Development  
**Player / media proxy / hls.js:** Not in scope (Phase 8.2+)

---

## 1. Architecture

```
Browser (same-origin)
  │  Cookie: zharfa_session (app auth)
  │  Cookie: zharfa_vod_cred (HttpOnly, AES-GCM sealed vault) — Path=/api/vod
  ▼
Next.js BFF  /api/vod/*
  │  Auth via existing session → Nest /identity/me
  │  CSRF: assertSameOrigin on mutating routes
  │  Allowlisted Nest paths only under /vod/*
  ▼
NestJS  /vod/playback-context | /vod/playback-sessions*
  │  AuthGuard + RateLimitStubGuard + VodEntitlementService
  ▼
Postgres PlaybackSession (+ VideoSecuritySetting TTL / concurrency)
```

- VOD token transport: **same-origin Next.js BFF** (OWNER-approved).
- Raw Nest `sessionToken` is **never** returned to browser JavaScript.
- Browser never chooses `accessMode`; Nest role → student vs review channels.
- No media / playlist / segment / key proxy in this phase (`playable: false` unchanged).

---

## 2. BFF route contracts

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/vod/playback-context?courseId&lessonId` | Authorized bootstrap metadata |
| `POST` | `/api/vod/playback-sessions` | Create session; seal token |
| `POST` | `/api/vod/playback-sessions/:sessionId/validate` | Validate via sealed credential |
| `POST` | `/api/vod/playback-sessions/:sessionId/revoke` | Revoke Nest + drop local |
| `POST` | `/api/vod/playback-sessions/:sessionId/renew` | Replacement-first renewal |

### Create request

```json
{ "courseId": "...", "lessonId": "...", "videoAssetId": "...", "deviceLabel": "optional" }
```

`accessMode` in the body is **rejected**.

### Safe create / renew response (no `sessionToken`)

```json
{
  "sessionId": "...",
  "expiresAt": "...",
  "courseId": "...",
  "lessonId": "...",
  "videoAssetId": "...",
  "accessMode": "student|owner_review|instructor_review",
  "playable": false,
  "encryption": "HLS-AES-128",
  "concurrentSessionLimit": 2,
  "revokedOldestSessions": 0
}
```

Nest additive endpoint: `GET /vod/playback-context?courseId&lessonId` (AuthGuard).

---

## 3. Token storage design

> **Superseded for runtime storage by Phase 8.1 Remediation (R1–R4) + H1 continuity redesign.**  
> See `docs/security/DX_VOD_PHASE8_1_REMEDIATION.md` and `docs/security/DX_VOD_PHASE8_1_H1_CONTINUITY_REDESIGN.md`.  
> Active design: **Redis** keys `vod:bff:cred:v1:{userId}:{sessionId}` with AES-GCM sealed values.  
> Nest renew is **two-phase**: `.../renew/prepare` → Redis durable pending → `.../renew/commit` (old token valid until commit).

**Historical (pre-remediation) note:** The initial 8.1 ship used an encrypted HttpOnly multi-entry cookie vault. Independent audit FAIL (H1/H2/H3/H4) required the Redis + Nest atomic renew remediation above.

---

## 4. User / session binding

- Application user identity is derived from `zharfa_session` → Nest `/identity/me` only.
- Client-supplied user ids are ignored.
- Sealed vault bound to `userId`; foreign vault → empty vault.
- Validate / revoke / renew require local credential for `(userId, sessionId)`; missing → `session_missing` (no cross-user existence probe).

---

## 5. Renewal lifecycle

1. Authenticate app user; load sealed credential for `sessionId`.
2. If not near expiry and `force !== true`, return current safe metadata (`renewed: false`, `reason: not_needed`) to avoid loops / multi-tab thrash.
3. Threshold: remaining ≤ `max(30s, 25% of issued→expires window)` using Nest-provided `expiresAt` (not a hardcoded absolute TTL).
4. If still fresh, Nest-validate; revoked/invalid → error; Nest down → `renewal_failed` **without** dropping old credential.
5. Create **replacement** session via Nest (same course/lesson/asset).
6. On create failure → preserve old sealed credential.
7. On create success → seal replacement into vault, **then** revoke old Nest session.
8. If seal fails after create → revoke the **new** Nest session; keep old cookie entry.

Concurrent-session policy remains Nest/`VideoSecuritySetting` authoritative (oldest revoked when at cap).

---

## 6. Revocation lifecycle

1. Auth + ownership via sealed credential.
2. Forward Nest revoke with server-held token.
3. Drop local entry (idempotent if already absent).
4. Cross-user without local credential: success-shaped local response (no Nest probe leak).

---

## 7. CSRF protection

Mutating BFF routes call `assertSameOrigin` (existing convention): Origin/Referer allowlist via `siteUrl()` / `WEB_ORIGIN`, production requires Origin/Referer. Session cookie remains `SameSite=Lax`.

---

## 8. Error handling

Stable BFF codes: `unauthenticated`, `invalid_request`, `forbidden`, `not_found`, `session_missing`, `session_invalid`, `session_expired`, `session_revoked`, `concurrent_limit`, `nest_unavailable`, `storage_unavailable`, `renewal_failed`, `csrf`.

Never returned: raw tokens, storage paths, DB details, stack traces, secret values.

---

## 9. Test coverage

| Layer | Location | Focus |
|---|---|---|
| Unit | `apps/web/lib/vod/*.spec.ts` | Seal/tamper, cross-user vault, scrubbing, renewal threshold, allowlist, CSRF origin, error mapping |
| Integration | `apps/api/src/vod/session/playback-context.integration.spec.ts` | DX bootstrap metadata, progressive exclusion, entitlement denial |
| Existing Nest | playback-session / delivery suites | Authz, concurrency, student vs review (unchanged authority) |

Browser E2E player tests: **not** in Phase 8.1 (no player).

---

## 10. Known limitations

- No hls.js / Player UI / media BFF (Phase 8.2).
- Nest create still returns `playable: false`.
- Progress / resume deferred.
- Cookie vault is per-browser-profile; clearing cookies drops local credentials (Nest sessions expire/revoke separately).
- BFF rate limiting relies on Nest `RateLimitStubGuard` + existing infra (no new web rate-limit service).

---

## 11. Operational requirements

- `SESSION_SECRET` set (Production mandatory).
- Nest API reachable via `API_INTERNAL_URL` / `NEXT_PUBLIC_API_URL`.
- `VideoSecuritySetting` row `default` present (TTL / max concurrent).
- HTTPS in Production so `Secure` cookies apply.

---

## 12. Explicit Phase 8.2 dependencies

Phase 8.2 (separate OWNER authorization) is expected to need:

- hls.js (or approved engine) Player UI
- Authenticated media/playlist/segment/key delivery through BFF or approved channel using **server-held** token
- No raw token exposure to JS
- Still no Production Nginx/MinIO unless separately authorized

**Phase 8.1 stops here.**
