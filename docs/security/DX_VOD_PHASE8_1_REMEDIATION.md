# DX VOD — Phase 8.1 Remediation (R1–R4)

**Date:** 2026-11-16  
**Trigger:** Independent Acceptance Audit = FAIL (H1, H2, H3, H4, M3)  
**Scope:** Phase 8.1 BFF + Nest playback session renew/context only  
**Phase 8.2 / Player / media proxy:** Not started  

This record does **not** claim Phase 8.1 accepted. It requests a new independent read-only re-acceptance audit and OWNER decision.

> **Follow-up:** After remediation independent audit **FAIL** on H1 continuity, OWNER authorized a two-phase prepare/commit redesign. See `docs/security/DX_VOD_PHASE8_1_H1_CONTINUITY_REDESIGN.md`.

---

## 1. Finding resolution status

| ID | Finding | Status |
|---|---|---|
| H1 | Renewal revoked Nest before durable credential store | **Resolved** — Nest in-place renew; Redis `putCredential` after Nest success; Redis failure → Nest revoke + delete Redis (no usable orphan). Soft skip preserves Redis when Nest renew not called. |
| H2 | Multi-entry cookie RMW last-writer-wins | **Resolved** — Redis store keyed by `userId` + `sessionId`. Legacy `zharfa_vod_cred` cleared (`maxAge: 0`). Fail-closed if `REDIS_URL` missing/unreachable. No in-memory Map. |
| H3 | Renew create-new consumed concurrent slot / revoked siblings | **Resolved** — Nest `renewSession` in-place token rotation (same `sessionId`); advisory lock; does not create an extra row; sibling sessions preserved (integration proven). |
| H4 | No Next Route Handler HTTP harness | **Resolved** — `apps/web/lib/vod/bff-http.integration.spec.ts` imports real route handlers; Redis real; Nest transport stub labeled. |
| M3 | Web package typecheck fail | **Resolved** — instructor-proxy import path + markdown textarea cast; `pnpm --filter @zharfa/web typecheck` exit 0. |
| M2 | Silent vault eviction | **Resolved** — no multi-entry cookie vault; Redis keys independent; no silent eviction of sibling credentials. |
| L1 | `clearVaultCookie` maxAge | **Resolved** — `clearLegacyVodCredentialCookie` sets `maxAge: 0`. |
| L2 | Misleading storage catch | **Resolved** — renew path persists via Redis after Nest; failure path revokes Nest explicitly. |
| L3 | Dead helpers | **Resolved** — removed unused `safeEqualString`; `scrubSessionToken` used on validate path. |
| M1 | `SESSION_SECRET` reuse | **Open (Production hardening)** — documented; not expanded in this remediation. |

---

## 2. Architecture (post-remediation)

```
Browser
  │  Cookie: zharfa_session only (app auth)
  │  sessionId in URL path (opaque reference)
  ▼
Next.js BFF /api/vod/*
  │  Redis: vod:bff:cred:v1:{userId}:{sessionId}  (AES-GCM sealed entry)
  │  Fail-closed without REDIS_URL
  ▼
Nest /vod/playback-sessions*
  │  create | validate | revoke | renew (in-place)
  ▼
Postgres PlaybackSession
```

### State transitions (renewal)

```
[ACTIVE + Redis(token1)]
    │ force / near-expiry
    ▼
Nest renewSession (advisory lock, rotate hash/TTL, same id)
    │ success
    ▼
Redis SET sealed(token2)     ← durable BFF copy
    │ fail → Nest revoke(session) + Redis DEL → error storage_unavailable
    ▼
[ACTIVE + Redis(token2)]  (same sessionId; concurrent slot unchanged)

Nest renew fail → Redis unchanged (token1 still valid)
```

### Create durability

```
Nest create → Redis SET → 201
Redis SET fail → Nest revoke(new) → 503 storage_unavailable
```

### Multi-tab / multi-lesson

Independent Redis keys per `(userId, sessionId)`. Renew of A cannot overwrite B’s key. No shared mutable cookie blob.

---

## 3. Nest atomic renew (H3)

- Endpoint: `POST /vod/playback-sessions/:sessionId/renew`
- Service: `PlaybackSessionService.renewSession`
- Same row: new `tokenHash`, new `expiresAt`, preserved course/lesson/asset/version/userId
- Re-runs `assertCanPlay` for accessMode/entitlement
- `pg_advisory_xact_lock(hashtext('vod-renew:'+sessionId))`
- Stale concurrent renew (hash mismatch) → `UnauthorizedException`
- Does **not** call `createSession` overflow revoke path

---

## 4. Redis credential store (H2)

| Property | Value |
|---|---|
| Key | `vod:bff:cred:v1:{userId}:{sessionId}` |
| Value | AES-GCM sealed single-entry vault |
| TTL | Derived from `expiresAt` (+ small grace) |
| Missing Redis | Fail closed (`storage_unavailable`) |
| Cross-user | Key includes `userId`; get requires match |

Infrastructure: existing project `REDIS_URL` (docker `zharfa-redis`). Added `ioredis` client to `@zharfa/web` only — no new Redis deployment.

---

## 5. HTTP test matrix (H4)

File: `apps/web/lib/vod/bff-http.integration.spec.ts`

| # | Scenario | Covered |
|---|---|---|
| 1 | Unauthenticated create → 401 | ✓ |
| 2 | Authenticated create → 201 | ✓ |
| 3 | JSON never contains sessionToken | ✓ |
| 4 | Legacy cookie cleared HttpOnly/SameSite/Path/host-only; no token in Set-Cookie | ✓ |
| 5 | Redis round-trip validate/renew/revoke | ✓ |
| 6 | Tampered ciphertext | ✓ |
| 7–8 | Foreign-user isolation | ✓ |
| 9 | Cross-Origin blocked | ✓ |
| 10 | GET playback-context | ✓ |
| 11 | accessMode rejected | ✓ |
| 12 | Nest 403 mapped without leak | ✓ |
| 13 | Invalid body / forged asset | ✓ |
| 14–15 | Independent sessions + renew isolation | ✓ |

**Doubles (labeled in file):** `next/headers` cookies; Nest `fetch` transport stub.  
**Real:** Route Handlers, Redis store, CSRF helper.  
**Nest authz/renew atomicity:** `playback-renew.integration.spec.ts`, `playback-context.integration.spec.ts` (real DB).

---

## 6. Exact test / typecheck execution

```text
pnpm --filter @zharfa/web test
→ 4 files, 26/26 passed, exit 0

pnpm --filter @zharfa/api exec vitest run \
  src/vod/session/playback-renew.integration.spec.ts \
  src/vod/session/playback-context.integration.spec.ts
→ 2 files, 6/6 passed, exit 0

pnpm --filter @zharfa/api typecheck  → exit 0
pnpm --filter @zharfa/web typecheck  → exit 0
pnpm --filter @zharfa/web lint       → exit 0 (pre-existing <img> warnings only)
pnpm --filter @zharfa/api lint       → stub echo (not claimed as real lint success)
```

### M3 baseline

Pre-remediation web typecheck failures:
1. Wrong relative import to `instructor-proxy` in `video-jobs/[jobId]/route.ts` (baseline path depth error).
2. `markdown-editor.tsx` textarea props mismatch with `@uiw/react-md-editor`.

Both fixed with minimal casts/path correction. Package typecheck now exits 0.

---

## 7. Regression / non-goals

- SITE_PROGRESSIVE / SpotPlayer / public catalog sanitization: unchanged.
- No `activeVideoAssetId` / `playbackProvider` writes.
- No hls.js / Player / playlist/segment/key proxy.
- No Production migration, Nginx, DNS, MinIO activation.
- No LessonProgress.

---

## 8. Remaining risks

1. **M1** — Prefer dedicated `VOD_BFF_CREDENTIAL_SECRET` in Production (not done here).
2. Nest `fetch` stub in BFF HTTP tests — Nest HTTP E2E of BFF→Nest wire not re-proven in one process; Nest suites cover service/authz.
3. After Nest renew + Redis failure, session is revoked (recover by create) — intentional fail-closed.
4. Production still blocked on Phase 7 M2/M4/M5/M6 gates.

---

## 9. Request

**Request a new independent read-only Phase 8.1 acceptance audit and OWNER decision.**  
Do not treat this remediation document as acceptance.  
**STOP — Phase 8.2 not authorized.**
