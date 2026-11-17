# DX VOD — Phase 8.1 Remediation Independent Acceptance Audit

**Date:** 2026-11-16  
**Mode:** Read-only / adversarial / independent  
**Scope:** Phase 8.1 remediation R1–R4  
**Previous verdict:** FAIL  
**Remediation claim:** `docs/security/DX_VOD_PHASE8_1_REMEDIATION.md`  
**Code/tests/deps/schema:** Not modified by this audit  

---

## 1. Executive verdict: **FAIL**

H2, H3, H4, and M3 are substantially addressed. **H1 remains unresolved** under the audit’s critical continuity rule.

In-place Nest renewal **invalidates the previous token before Redis durably stores the replacement**. On Redis persistence failure the BFF **revokes** the Nest session and deletes Redis. That leaves the user with **neither** a usable old credential **nor** a durably recoverable replacement. Crash between Nest commit and Redis `SET` similarly strands an ACTIVE Nest session whose only new plaintext token was never persisted and cannot be recovered from Redis (which still holds the obsolete token).

**Unresolved High finding → PASS blocked.** OWNER should reject Phase 8.1 acceptance until H1 continuity is redesigned.

Phase 8.2 was not started. No Production/Nginx/MinIO/player work observed in this audit.

---

## 2. Finding-by-finding status vs prior FAIL

| ID | Prior | Remediation claim | Independent status |
|---|---|---|---|
| **H1** | High — revoke before durable store | Resolved | **UNRESOLVED (High)** — see §3 |
| **H2** | High — cookie RMW | Resolved | **Resolved** — Redis keyed store; fail-closed; no Map/cookie vault DB |
| **H3** | High — renew vs concurrent cap | Resolved | **Resolved** — Nest in-place rotate; sibling sessions preserved in DB integration |
| **H4** | High — no Route Handler HTTP | Resolved | **Conditionally resolved** — real handlers + Redis; Nest transport stubbed; gaps in durability/Secure/production cookie assertions |
| **M3** | Medium — web typecheck fail | Resolved | **Resolved** — web/api typecheck exit 0 |
| M2 | Medium — silent eviction | Claimed resolved | **Mostly resolved**; residual Medium: Redis TTL can drop BFF cred while Nest session still ACTIVE |
| M1 | Medium — SESSION_SECRET | Open | **Open (Production)** |
| L1–L3 | Low | Claimed resolved | **Resolved** on inspection |

---

## 3. H1 — Renewal durability (highest priority)

### 3.1 Inspected sequence

**Symbols:**  
`POST` — `apps/web/app/api/vod/playback-sessions/[sessionId]/renew/route.ts`  
`PlaybackSessionService.renewSession` — `apps/api/src/vod/session/playback-session.service.ts`  
`putCredential` / `deleteCredential` — `apps/web/lib/vod/credential-store.ts`

Observed order:

1. `getCredential` → Redis holds `token1`
2. Nest `POST .../renew` with `token1`
3. Nest transaction: advisory lock → verify hash → **update `tokenHash` to hash(token2)** → commit  
   → **`token1` is invalid immediately after commit**
4. BFF `putCredential(token2)`
5. On Redis failure: Nest revoke(`token2`) + `deleteCredential` → 503 `storage_unavailable`

### 3.2 Answers to mandatory questions

| # | Question | Answer |
|---|---|---|
| 1 | Does Nest invalidate previous token before Redis confirms durable replacement? | **Yes.** DB `tokenHash` rotates in Nest txn before Redis `SET`. |
| 2 | Can previous credential remain valid until replacement persistence succeeds? | **No.** After Nest commit, Redis still has `token1`, but Nest rejects `token1`. |
| 3 | Redis unavailable after Nest rotate? | BFF attempts revoke of rotated session + Redis DEL; returns 503. User cannot validate/renew with Redis `token1`. Replacement never stored. |
| 4 | Redis write succeeds but HTTP response lost? | Nest + Redis both have `token2`. Retry validate/renew can work. Continuity OK for this case. |
| 5 | Crash between Nest renew and Redis persistence? | Nest ACTIVE with `token2`; Redis still `token1`. Retry renew with Redis `token1` → Nest unauthorized. **`token2` plaintext lost** (returned once). No staged recovery. |
| 6 | Can retry safely recover the replacement credential? | **No** for (3) and (5). Create-new is the only recovery after revoke or stranded rotate. |
| 7 | Does revoke-on-Redis-failure destroy the only recoverable session? | **Yes.** That is the documented remediation path — and it violates the continuity rule below. |
| 8 | Idempotent under retries/duplicates? | Nest concurrent renew: one winner (integration tested). BFF retry after success: Redis already `token2`, Nest renew with `token2` can rotate again (not harmful). BFF retry after Nest success + Redis fail + revoke: must create. **Not** continuity-idempotent across Redis failure. |
| 9 | Transaction / staged rotation / grace / recoverable dual-valid window? | **None across Nest↔Redis.** Nest DB txn is atomic alone. No grace where both tokens validate. No outbox / pending_token / two-phase commit. |

### 3.3 Critical acceptance rule

> A Redis failure must not leave the user with neither a usable old credential nor a durably recoverable replacement.

**Actual behavior on Redis failure after Nest rotate:** neither.  
**Remediation’s “revoke on Redis failure” is cleanup of an orphan Nest slot, not safe rollback of the user’s playback continuity.**

Additional defect in the same file (lines 103–108): if Nest returns success but body lacks `sessionToken`/`sessionId`, BFF returns `renewal_failed` **without** revoking Nest or updating Redis → Nest already rotated; Redis still `token1` → stranded ACTIVE session.

### 3.4 Concrete failure scenarios

**F1 — Redis SET fails after Nest renew**  
Reproduce: Nest renew OK; force Redis error on `putCredential`.  
Result: revoke path → no Nest session, no Redis cred → user must create anew. Continuity broken.

**F2 — Process crash after Nest commit, before Redis SET**  
Result: ACTIVE Nest (`token2`), Redis (`token1`). BFF renew/validate with stored token fails. No way to learn `token2`. Slot occupied until TTL/manual revoke.

**F3 — Malformed Nest renew JSON after rotate**  
Result: 503 `renewal_failed`; Redis unchanged; Nest rotated — same stranding as F2 without even attempting Redis write.

### 3.5 H1 verdict: **UNRESOLVED (High)**

Minimum direction for a future fix (not implemented here): Nest must not commit sole validity of `token2` until BFF durability is assured — e.g. dual-hash grace window, pending rotation state, or Nest holding/returning a recoverable handle; or BFF must be able to complete Redis write inside a protocol that can roll Nest back to `token1` without destroying the session.

---

## 4. H2 — Redis store & multi-session isolation: **Resolved**

**Paths:** `credential-store.ts`, `redis-client.ts`, create/validate/revoke/renew routes.

| Check | Result |
|---|---|
| Key `vod:bff:cred:v1:{userId}:{sessionId}` | Fixed prefix; `userId` from `/identity/me`; `sessionId` opacity-checked |
| Cross-user | Get requires vault/entry `userId` match; HTTP test USER_B cannot validate/revoke/renew USER_A |
| No Map / cookie vault DB | Confirmed; legacy cookie cleared with `maxAge: 0` |
| Fail-closed | `REDIS_URL` missing / connect fail → errors; no silent fallback |
| Independent lessons/tabs | Separate Redis keys; HTTP test create A+B then renew A leaves B |
| Silent discard while Nest active | No cookie eviction. **Residual M-a:** Redis TTL expiry can remove BFF cred while Nest row still ACTIVE (no Nest revoke on TTL) |

Key injection: `looksLikeOpaqueId` rejects `:` `/` whitespace; keys concatenate server-derived userId — adequate for this design.

---

## 5. H3 — Nest in-place renew: **Resolved**

**Symbols:** `PlaybackSessionController.renew`, `PlaybackSessionService.renewSession`  
**Evidence:** `playback-renew.integration.spec.ts` — sibling session survives renew; concurrent renew → one fulfill / one reject.

| Check | Result |
|---|---|
| Same `sessionId` | Yes |
| Token rotation | `generatePlaybackSessionToken` + SHA-256 hash |
| Advisory lock | `pg_advisory_xact_lock(hashtext('vod-renew:'+sessionId))` inside txn |
| Concurrent serialize | Hash mismatch after winner; integration proven |
| Bindings preserved | course/lesson/asset/version columns not rewritten away; entitlement re-asserted |
| `accessMode` | Recomputed via `assertCanPlay`; not client-controlled |
| Concurrent cap | No `createSession` overflow path; no unrelated revoke |
| Nest+Redis atomicity | Nest-only; cross-store continuity is H1 (unresolved) |

Pre-verify outside txn is OK given in-txn hash re-check. Failed txn does not partial-commit Nest hash.

---

## 6. H4 — Next Route Handler HTTP: **Conditionally resolved**

**File:** `apps/web/lib/vod/bff-http.integration.spec.ts`

### Real vs doubles

| Component | Role |
|---|---|
| App Router `POST`/`GET` exports | **Real** |
| Redis credential store | **Real** (requires `REDIS_URL`) |
| `assertSameOrigin` | **Real** |
| `next/headers` `cookies()` | **Double** (Next runtime boundary) |
| Nest `fetch` | **Double** (transport stub — labeled) |

Nest AuthGuard / entitlement / concurrent renew **not** proven by this file; covered separately by Nest DB integration tests.

### Coverage vs required matrix

| Required | Status |
|---|---|
| Unauthenticated create 401 | Yes |
| Authenticated create; no `sessionToken` in JSON | Yes |
| Set-Cookie / legacy clear HttpOnly, SameSite, Path, host-only | Partial — asserts clear of `zharfa_vod_cred`; **Secure under `NODE_ENV=production` not strongly asserted** |
| Validate/renew/revoke round-trip | Yes (via Redis, not VOD cookie jar) |
| Tampered credential | Yes (corrupt Redis ciphertext) |
| Cross-user | Yes |
| CSRF cross-origin | Yes |
| Invalid body / forged asset | Yes |
| Upstream 403/503 without leak | Partial (403 path exercised; 503 leak path less complete) |
| Multi-session isolation | Yes |
| Concurrent renewal + **failure recovery (H1)** | **Not tested** at BFF |
| “Fails when control disabled” | **Not demonstrated** |

H4 no longer blocks as “no harness,” but does not prove H1 durability.

---

## 7. M3 — Typecheck / lint evidence

| Command | Exit | Notes |
|---|---|---|
| `pnpm --filter @zharfa/web typecheck` | **0** | Prior instructor-proxy path + markdown cast addressed |
| `pnpm --filter @zharfa/api typecheck` | **0** | |
| `pnpm --filter @zharfa/web lint` | **0** | Real `next lint`; unrelated `<img>` warnings |
| `pnpm --filter @zharfa/api lint` | **0** | **Stub** (`echo "lint: pending eslint setup"`) — **not** real lint success |

Markdown fix uses `ComponentProps` cast — small, acceptable for M3; not a security control.

---

## 8. Regression / scope: **PASS**

- No hls.js / Player / playlist / segment / key proxy in web deps or VOD BFF.
- No LessonProgress / progress schema work in remediation scope.
- SITE_PROGRESSIVE / SpotPlayer / catalog sanitization not altered by renew/Redis work.
- `getPlaybackContext` still reads-only `playbackProvider` / `activeVideoAssetId`.
- Redis client added to web against **existing** `REDIS_URL` — not a new Redis deployment; acceptable as remediation of H2 using existing infra.
- No Production migration / Nginx / MinIO / DNS changes in this audit window.

---

## 9. Additional security observations

| ID | Sev | Note |
|---|---|---|
| **H1** | High | Continuity rule failed — §3 |
| **M-a** | Medium | Redis TTL can orphan Nest ACTIVE without BFF cred / without Nest revoke |
| **M1** | Medium | AEAD still keyed from `SESSION_SECRET` (+ purpose prefix); Production should split secrets |
| **M-b** | Medium | Redis TLS/AUTH not enforced in client options; depends on `REDIS_URL` deployment |
| **L-a** | Low | Renew malformed Nest body after rotate lacks cleanup (stranding) |
| **I-a** | Info | `accessChannelHint` still returned on context |
| **I-b** | Info | API lint stub |

Token leakage: create/validate/renew responses scrubbed in handlers; HTTP tests assert absence of `vodsess_` in JSON. No `console.log` of tokens in `lib/vod`. Nest stub responses contain tokens only server-side in tests.

Rate-limit / entitlement: Nest guards remain on create/validate/revoke/renew; BFF does not weaken them.

---

## 10. Test evidence (executed this audit)

```text
pnpm --filter @zharfa/web test
→ 4 files, 26/26 passed, exit 0

pnpm --filter @zharfa/api exec vitest run \
  src/vod/session/playback-renew.integration.spec.ts \
  src/vod/session/playback-context.integration.spec.ts
→ 2 files, 6/6 passed, exit 0

pnpm --filter @zharfa/web typecheck → exit 0
pnpm --filter @zharfa/api typecheck → exit 0
pnpm --filter @zharfa/web lint      → exit 0 (warnings only)
pnpm --filter @zharfa/api lint      → stub (not claimed as ESLint pass)
```

---

## 11. Mocks and untested boundaries

1. Nest HTTP from BFF (AuthGuard wire) — stubbed in H4 suite.  
2. H1 Redis-failure / crash recovery — **untested**.  
3. Dual-valid grace / staged rotation — **absent**.  
4. Production `Secure` cookie flag — weak/absent assertion.  
5. Redis AUTH/TLS — not covered.  
6. End-to-end browser multi-tab — logical Redis key isolation only.

---

## 12. OWNER recommendation

**Reject Phase 8.1 acceptance** until H1 is redesigned so that:

- Either the old Nest token remains valid until the replacement is durably in Redis, **or**
- The replacement is durably recoverable after Nest commit without depending on a single ephemeral HTTP body, **and**
- Redis failure does not require destroying the user’s only playback session as the “happy” cleanup path.

H2/H3/M3 progress is real and should be retained. H4 harness is a valid foundation but insufficient alone.

**Do not authorize Phase 8.2** on the basis of this remediation.

---

## 13. Confirmation

- Audit-only: no source/test/dependency/schema/migration/infrastructure modifications except creation of this report.  
- No Player / hls.js / media proxy / Production work performed.  
- **STOP — waiting for OWNER decision.**
