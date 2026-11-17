# DX VOD — Phase 8.1 H1 Continuity Independent Re-Acceptance Audit

**Date:** 2026-11-16  
**Mode:** Read-only / adversarial / independent  
**Scope:** H1 two-phase renewal continuity redesign only  
**Previous verdict:** FAIL — H1 unresolved  
**Implementation claim:** `docs/security/DX_VOD_PHASE8_1_H1_CONTINUITY_REDESIGN.md`  
**Code/tests/deps/schema:** Not modified by this audit (report file only)

---

## 1. Executive verdict

### H1 status: **CONDITIONAL PASS**

### Overall Phase 8.1: **not auto-accepted** — OWNER decision required

The redesign **eliminates the prior critical failure mode** in which Nest invalidated the old `tokenHash` before Redis durably held a replacement, and then revoked the session on Redis failure (leaving neither usable old nor recoverable replacement).

Traced behavior now:

1. **Prepare** writes `pending*` only; `tokenHash` unchanged.  
2. **Redis SET** stores old plaintext + pending plaintext + `rotationId` in one sealed value (`SET` with EX).  
3. **Redis SET failure** → Nest **abort** (best-effort); old Nest + old Redis preserved.  
4. **Commit** atomically swaps `tokenHash` ← `pendingTokenHash` under the same session advisory lock.  
5. **Promote failure after commit** leaves Redis with durable `pendingSessionToken`; validate/renew can recover without Nest revoke.

No **Critical** or **High** finding remains against the H1 continuity rule itself.

**Conditional** because of residual **Medium** issues: BFF renew always resumes a stale Redis pending after a superseded Nest prepare (renew can stick until Redis TTL), incomplete real Nest+Redis failure-injection for the abort path, and commit without re-running entitlement.

Phase 8.2 / Player / media proxy: not present in this scope.

---

## 2. Exact implementation inspected

| Symbol | Path |
|---|---|
| `prepareRenewSession` | `apps/api/src/vod/session/playback-session.service.ts` |
| `commitRenewSession` | same |
| `abortRenewSession` | same |
| `loadAndVerifyToken` | same (authz for validate/delivery/revoke) |
| Controller prepare/commit/abort | `playback-session.controller.ts` |
| BFF renew | `apps/web/app/api/vod/playback-sessions/[sessionId]/renew/route.ts` |
| BFF validate recovery | `.../validate/route.ts` |
| Redis store | `apps/web/lib/vod/credential-store.ts` `putCredential` / `getCredential` |
| Migration | `packages/database/prisma/migrations/20261116200000_dx_vod_phase81_h1_pending_rotation/migration.sql` |

**Durable sources of truth**

| Concern | Source of truth |
|---|---|
| Which token Nest accepts | Postgres `PlaybackSession.tokenHash` |
| Pending rotation | Postgres `pendingRotationId` / `pendingTokenHash` / `pendingExpiresAt` |
| BFF plaintext for Nest calls | Redis sealed entry (old + optional pending) |

---

## 3. Old-token continuity

| Claim | Verdict | Evidence |
|---|---|---|
| Prepare does not invalidate `tokenHash` | **Pass** | Update sets only pending* + metadata; comment and code leave `tokenHash`/`expiresAt` unchanged |
| Old usable while pending | **Pass** | Nest integration: validate(old) succeeds after prepare; `loadAndVerifyToken` compares only `tokenHash` |
| Redis SET failure preserves old | **Pass (code)** | Abort + return 503; Redis key untouched on failed `putCredential`; Nest old hash intact |
| Abort preserves old | **Pass** | Clears pending* only; integration test validates old after abort |
| Expired pending does not kill old | **Pass** | Commit rejects expired `pendingExpiresAt`; old `tokenHash`/`expiresAt` unchanged until commit |
| Concurrent validate during prepare | **Pass** | Validate uses old hash; pending hash ignored |

### Paths that invalidate the old token

Only:

1. **`commitRenewSession`** successful swap (`tokenHash = pendingTokenHash`).  
2. **`revokeSession`** (clears pending* and sets REVOKED).  
3. **Expiry** of the active `expiresAt` (unchanged by prepare).  
4. **Concurrent-session overflow on create** of a *different* session (pre-existing create policy — not renew).

Prepare / abort do **not** invalidate the old token.

---

## 4. Pending-token security

| Claim | Verdict | Evidence |
|---|---|---|
| Pending cannot authorize before commit | **Pass** | `loadAndVerifyToken` / `requireValidSession` match **only** `tokenHash`, never `pendingTokenHash` |
| Delivery / key authz | **Pass** | Delivery and content-key paths call `requireValidSession` → same hash check |
| Bound to user/session | **Pass** | Pending rows on same session; commit requires `userId` + matching `rotationId` + hash of presented new token |
| Cross-session use | **Pass** | Token validated against `sessionId` row; hash must equal that row’s `tokenHash` (pending never equals until commit) |
| Leakage in BFF JSON | **Pass (static)** | Responses use `safeCreateResponse` / scrubbed validate; Nest prepare returns token to BFF only |
| Expired/aborted pending rejected | **Pass** | Commit checks `pendingExpiresAt` and `pendingRotationId`; abort clears pending; aborted rotationId cannot commit |

---

## 5. Crash-boundary matrix (A–H)

| Boundary | Nest durable | Redis durable | Valid token | Retry recovery | Permanent loss? | Sibling impact? |
|---|---|---|---|---|---|---|
| **A** Before prepare | ACTIVE old | old | old | prepare again | No | No |
| **B** After prepare, before Redis SET | pending* + old hash | old only | old | prepare supersedes pending; or abort | No (orphan pending until supersede) | No |
| **C** During Redis SET fail | pending* then abort (best-effort) | old unchanged | old | yes | No if abort fails: pending orphan until supersede; old still valid | No |
| **D** After Redis SET, before commit | pending* + old | old + pending plaintext + rotationId | old | renew resumes `finishCommit` | No | No |
| **E** During Nest commit (txn abort) | unchanged | old + pending | old | retry commit | No | No |
| **F** After Nest commit, before Redis promote | new hash; pending cleared | still old + pending plaintext | **new** (Nest) | validate promotes; renew idempotent commit + promote | No — plaintext pending still in Redis | No |
| **G** During Redis promote fail | new | old + pending | new | same as F | No | No |
| **H** After promote, HTTP lost | new | new | new | validate/renew with Redis new | No | No |

### Redis promote failure after commit — claim verified

After F/G, Redis still contains `pendingSessionToken` (plaintext) and `rotationId` inside the sealed blob.  
`validate` attempts old → fails → idempotent `commit` → validate pending → `putCredential` promote.  
`renew` sees `ROTATION_PENDING` and calls `finishCommit` → idempotent Nest commit → promote.  
**Idempotent commit alone is not enough; durable pending plaintext in Redis is what enables recovery.** That durable copy is present by design after a successful Redis SET in step 2.

---

## 6. Abort/commit races and idempotency

| Scenario | Analysis |
|---|---|
| Abort ∥ commit | Same `pg_advisory_xact_lock(vod-renew:sessionId)` — serialized. Abort-before-commit → commit fails; old valid. Commit-before-abort → pending null; abort no-op (does **not** revert committed hash). |
| Duplicate prepare | Always new `rotationId`; supersedes Nest pending. Old remains valid. |
| Duplicate commit | Idempotent when `tokenHash` already equals new hash and pending cleared. |
| Duplicate abort | Second abort: no pending / mismatch → success no-op. |
| Commit after abort | Fails (no matching pending). Old valid. |
| Abort after commit | No-op; cannot un-commit. |
| Concurrent renew | Nest prepare race: last pending wins; integration covers two prepares + one commit winner. |
| Renew ∥ revoke | Revoke clears pending and REVOKEs; renew thereafter fails. |
| Renew ∥ expiry | Prepare/validate reject expired old; commit rejects expired pending. |

### Medium residual — stale Redis pending after Nest supersede (**M-H1-1**)

If Tab A Redis-stores pending for `rotationId1`, then Tab B `prepare` supersedes Nest to `rotationId2`:

- Nest pending is `rotationId2`; old token still valid.  
- Tab A Redis still has `rotationId1` + pending plaintext1.  
- BFF renew **always** resumes `finishCommit` when `rotationState === ROTATION_PENDING` and **never re-prepares**.  
- Commit with stale `rotationId1` fails repeatedly → renew stuck until Redis TTL drops the key.  
- **Validate with old still works** (continuity of playback preserved).  
- Renewal progress is impaired until TTL/manual clear.

This is **not** the original “neither credential” H1 hole, but it is incomplete concurrent-renew recovery.

---

## 7. Redis durability analysis

| Topic | Verdict |
|---|---|
| Atomic old+pending store | **Pass** — single `SET` of one sealed JSON envelope |
| Partial write | Redis `SET` is atomic at key level |
| TTL | Derived from entry `expiresAt` (old expiry while pending); not unbounded |
| Encryption | AES-GCM seal with `SESSION_SECRET` purpose prefix (M1 Production split still open) |
| Fail-closed | No Map / cookie vault fallback |
| Key isolation | `vod:bff:cred:v1:{userId}:{sessionId}` |
| Stale overwrite | Last `SET` wins per key — see M-H1-1 for cross-tab prepare supersede |
| Old removal | Only after Nest commit success, on promote (or validate recovery promote) |

---

## 8. Session policy / authorization

| Check | Verdict |
|---|---|
| Ownership | AuthGuard + `userId` checks on prepare/commit/abort |
| Bindings preserved | Commit does not rewrite course/lesson/asset/version columns |
| Entitlement | Revalidated on **prepare** via `assertCanPlay`; **not** re-checked on commit (**M-H1-2**) |
| accessMode | Server-derived on prepare; not client-chosen |
| Concurrent cap | Renew does not create a second row; sibling isolation proven in Nest tests |
| Review channel | Unchanged entitlement role paths |
| AuthGuard / rate limit | Controllers still `@UseGuards(AuthGuard, RateLimitStubGuard)` |

---

## 9. Migration review

`20261116200000_dx_vod_phase81_h1_pending_rotation/migration.sql`:

- Additive `ALTER TABLE ... ADD COLUMN` only (nullable pending fields).  
- Unique indexes on `pendingRotationId` / `pendingTokenHash` (Postgres allows multiple NULLs).  
- No DROP/TRUNCATE/history rewrite.  
- Existing sessions: pending null → behavior unchanged.  
- This audit did **not** run Production migrate; Dev apply was prior implementation work.

---

## 10. Test evidence and limitations

### Executed this audit

```text
pnpm --filter @zharfa/api exec vitest run \
  src/vod/session/playback-renew.integration.spec.ts \
  src/vod/session/playback-context.integration.spec.ts
→ 2 files, 7/7 passed, exit 0

pnpm --filter @zharfa/web test
→ 4 files, 26/26 passed, exit 0

pnpm --filter @zharfa/api typecheck → exit 0
pnpm --filter @zharfa/web typecheck → exit 0
```

### Nest integration covers (real DB)

- Old valid during pending; new rejected before commit  
- Commit invalidates old; new valid  
- Sibling session untouched  
- Abort preserves old  
- Concurrent prepare + single winning commit  
- Idempotent commit  

### Not covered / doubles

| Gap | Notes |
|---|---|
| BFF Redis SET failure → abort | **Code-reviewed**; not exercised with real Nest in HTTP suite (Nest `fetch` stubbed) |
| Promote failure after commit | Validate recovery **code-reviewed**; not failure-injected end-to-end |
| Abort∥commit race | Lock analysis; no dedicated stress test |
| Stale Redis pending after supersede (M-H1-1) | **Untested** |
| Redis mocked? | BFF HTTP uses **real Redis**; Nest side of renew in that file is **stubbed** |

---

## 11. Regression / scope

- H2 Redis keyed store remains; no cookie vault DB.  
- H3 sibling isolation remains (Nest renew tests).  
- H4 handler HTTP suite still passes (26).  
- No hls.js / Player / media proxy / playlist / segment / key delivery in this redesign.  
- SITE_PROGRESSIVE / SpotPlayer / catalog sanitization untouched by renew paths.  
- No Production deployment in this audit.

---

## 12. Findings summary

| ID | Sev | Status |
|---|---|---|
| Prior H1 (invalidate before Redis + revoke) | High | **Resolved** |
| **M-H1-1** Stale Redis pending resume after Nest prepare supersede | Medium | Open |
| **M-H1-2** Commit skips entitlement re-check | Medium | Open |
| **M-H1-3** Incomplete real Nest+Redis failure-injection for abort/promote | Medium | Open (evidence gap) |
| **M1** SESSION_SECRET coupling for seal | Medium | Production hardening (prior) |
| **L-H1-1** Abort after Redis fail is best-effort (`.catch`) | Low | Orphan pending until supersede; old still valid |
| **L-H1-2** No background cleanup of expired Nest pending* | Low | |
| **I-H1-1** Prepare always mints new rotationId (no same-id prepare) | Info | By design |

No unresolved Critical/High against the H1 continuity rule.

---

## 13. OWNER recommendation

**Accept H1 as CONDITIONAL PASS for Development** if OWNER accepts Medium residuals M-H1-1…3 as follow-ups (or requires a small fix for M-H1-1 before full Phase 8.1 acceptance).

**Do not treat this as automatic full Phase 8.1 PASS** without a consolidated Phase 8.1 re-acceptance covering H2–H4/M3 plus this H1 result.

**Do not authorize Phase 8.2** solely on this report.

Suggested follow-ups (not implemented here):

1. On renew commit failure with stale rotation, clear Redis pending state and re-prepare (or compare Nest pendingRotationId).  
2. Re-assert entitlement on commit (or short pending TTL + prepare-only entitlement with documented race).  
3. Add Nest+Redis failure-injection tests for Redis SET→abort and promote-after-commit recovery.

---

## 14. Confirmation

- Audit-only aside from creating this report.  
- No source/test/dependency/schema/infrastructure changes during the audit.  
- No Phase 8.2 / Player / hls.js / Production work.  

**STOP — waiting for OWNER decision.**
