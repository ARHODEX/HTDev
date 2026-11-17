# DX VOD — Phase 8.1 H1 Continuity Redesign

**Date:** 2026-11-16  
**Authorization:** OWNER-approved H1-only remediation  
**Phase 8.2:** Not started  

---

## 1. Problem

Single-shot Nest in-place renew invalidated `tokenHash` before Redis stored the replacement. Redis failure (or crash) left the user with neither a usable old credential nor a recoverable replacement.

## 2. State machine

| State | Nest | Redis BFF |
|---|---|---|
| `ACTIVE_OLD` | `tokenHash` = H(old) | `sessionToken` = old |
| `ROTATION_PENDING` | `tokenHash` = H(old); `pendingTokenHash` = H(new); `pendingRotationId` set | old + `pendingSessionToken` + `rotationId` |
| `ROTATION_COMMITTED` | `tokenHash` = H(new); pending* cleared | `sessionToken` = new; pending cleared |

Old token remains Nest-valid until **commit**.

## 3. Sequence

1. BFF `POST .../renew/prepare` with old token  
2. Nest persists pending* **without** changing `tokenHash`  
3. BFF Redis `SET` durable pending envelope (old + new + rotationId)  
4. On Redis failure → Nest `.../renew/abort` → old Nest + old Redis preserved  
5. BFF `POST .../renew/commit` with `{ rotationId, sessionToken: new }`  
6. Nest atomically swaps `tokenHash` ← pending; clears pending*  
7. BFF Redis promote pending → active  
8. Sanitized response (no raw token)

### Recovery

- Crash after prepare, before Redis: abort or superseding prepare; old valid  
- Crash after Redis pending, before commit: renew resumes commit from Redis pending  
- Crash after commit, before Redis promote: validate tries pending + idempotent commit, then promotes  
- Duplicate commit: idempotent success when Nest already on new hash  

## 4. Nest API

- `POST /vod/playback-sessions/:id/renew/prepare`  
- `POST /vod/playback-sessions/:id/renew/commit`  
- `POST /vod/playback-sessions/:id/renew/abort`  

Schema: `pendingRotationId`, `pendingTokenHash`, `pendingExpiresAt`, `pendingPreparedAt`  
Migration: `20261116200000_dx_vod_phase81_h1_pending_rotation`

Concurrent slot unchanged (no extra session row). Sibling sessions not revoked.

## 5. Continuity guarantee

| Failure | User outcome |
|---|---|
| Redis down before prepare | 503; old unchanged |
| Redis SET fail after prepare | abort pending; **old usable** |
| Nest commit fail after Redis pending | old Nest-valid; Redis keeps pending for retry |
| Nest commit OK, Redis promote fail | Nest new valid; validate/renew recovers via pending + idempotent commit |
| Process crash mid-flight | recoverable via above states |

Revoke-on-Redis-failure of the **only** Nest session is **not** used after prepare/commit.

## 6. Tests

- Nest: `playback-renew.integration.spec.ts` — pending validity, commit, abort, concurrent prepare, sibling isolation  
- Web: `bff-http.integration.spec.ts` — prepare/commit stubs + multi-session Redis isolation  

## 7. Non-goals

No Phase 8.2 / Player / hls.js / media proxy / Production infra beyond Dev migration of pending columns.

---

## 8. Final hardening follow-up

See `docs/security/DX_VOD_PHASE8_1_FINAL_HARDENING.md` for:
- Nest `GET .../renew/status` reconciliation (M-H1-1)
- Commit-time `assertCanPlay` (M-H1-2)
- Nest+Redis continuity failure-injection suite (M-H1-3)
