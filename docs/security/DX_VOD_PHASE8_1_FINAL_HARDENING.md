# DX VOD — Phase 8.1 Final Hardening & Acceptance Candidate

**Date:** 2026-11-16  
**Mode:** Hostile engineering closure of Phase 8.1  
**Phase 8.2 / Player / media proxy:** Not started  
**Claim:** Acceptance **candidate** for independent re-audit — not self-certified PASS

---

## 1. Executive verdict

**Internal engineering verdict: READY FOR INDEPENDENT ACCEPTANCE AUDIT**

| Gate | Status |
|---|---|
| Critical findings | **Zero known** |
| High findings (H1–H4 continuity/isolation/HTTP) | **Addressed** |
| Medium compromising continuity/authz/isolation/rotation | **M-H1-1, M-H1-2, M-H1-3 closed in code + tests** |
| Residual Medium/Low | Documented below (non-blocking if OWNER agrees) |

This document does **not** replace an independent read-only acceptance audit.

---

## 2. Previous findings → final status

| ID | Topic | Final status |
|---|---|---|
| H1 | Renew before durable store / revoke-as-rollback | **Closed** — two-phase prepare/commit; abort on Redis SET fail; no revoke-as-rollback after commit |
| H2 | Cookie RMW multi-session | **Closed** — Redis keyed store; fail-closed; legacy cookie cleared |
| H3 | Renew vs concurrent cap / siblings | **Closed** — same sessionId; no extra slot; sibling tests |
| H4 | Next Route Handler HTTP | **Closed** — real handlers + real Redis; Nest transport stub labeled |
| M3 | Web typecheck | **Closed** — exit 0 |
| M-H1-1 | Stale Redis pending after supersede | **Closed** — `GET .../renew/status` + `decideRenewReconcile` + strip/re-prepare |
| M-H1-2 | Commit without entitlement | **Closed** — `assertCanPlay` at commit; abort pending on deny |
| M-H1-3 | Failure-injection Nest+Redis | **Closed** — `playback-renew-continuity.integration.spec.ts` (real Nest + real Redis) |
| M1 | SESSION_SECRET coupling | **Open (Production hardening)** — purpose-prefixed AEAD; dedicated secret recommended later |
| M-a | Redis TTL vs Nest ACTIVE | **Accepted residual** — BFF loses cred at Redis TTL; Nest expires independently; no silent multi-entry eviction |
| L\* | clear cookie maxAge, helpers | **Closed** earlier |

---

## 3. Architecture changes (this pass)

```
BFF renew:
  Redis get
  → Nest GET renew/status (reconcile)
  → commit | promote_committed | clear_stale+prepare | prepare
  → Nest prepare (old tokenHash unchanged)
  → Redis SET (old + pending + rotationId)   [fail → Nest abort]
  → Nest commit (entitlement re-check + swap)
  → Redis promote
```

New Nest endpoints:
- `GET /vod/playback-sessions/:id/renew/status`
- Existing prepare / commit / abort retained; commit now requires `EntitlementActor`

---

## 4. Rotation state machine

| Phase | Nest | Redis |
|---|---|---|
| ACTIVE_OLD | `tokenHash=H(old)` | `sessionToken=old` |
| ROTATION_PENDING | + `pending*` | old + pending + rotationId |
| SUPERSEDED (BFF view) | pendingRotationId ≠ Redis | strip pending → ACTIVE_OLD |
| ROTATION_COMMITTED | `tokenHash=H(new)` | `sessionToken=new` |

Stable identity: `vodrot_*` rotationId. Superseded IDs cannot commit (`ROTATION_SUPERSEDED`).

---

## 5. Failure boundaries (summary)

| Failure | Outcome |
|---|---|
| Redis before prepare | 503; unchanged |
| Redis SET after prepare | Nest abort; old Nest+Redis kept |
| Abort best-effort fail | Old still valid; pending orphan until supersede/status reconcile |
| Commit entitlement deny | Pending aborted; old kept; replacement never usable |
| Commit superseded | Redis stripped; 409 retry; old kept |
| Commit OK, promote fail | Nest new valid; Redis pending plaintext → validate/renew recover |
| Concurrent prepare | Nest last-writer pending; BFF reconcile prevents stale commit |

---

## 6. Entitlement guarantees

- Prepare: `assertCanPlay`
- **Commit: `assertCanPlay` again** (M-H1-2)
- On deny: abort matching pending; old `tokenHash` remains
- **Explicit old-session behavior:** existing ACTIVE session token remains Nest-valid until expiry/revoke even if enrollment later removed (validate does not re-check entitlement). Renewal/commit cannot mint a new authorized token without current entitlement. Refunded/unpublished/review gates enforced via entitlement service on prepare+commit.

---

## 7. Multi-tab / concurrency

- Nest advisory lock `vod-renew:{sessionId}`
- Redis per `(userId, sessionId)` key
- Status reconciliation prevents stale pending deadlock (M-H1-1)
- Sibling sessions unaffected (integration proven)
- Late abort cannot un-commit

---

## 8. HTTP integration matrix (H4)

`apps/web/lib/vod/bff-http.integration.spec.ts` — real App Router handlers, **real Redis**, Nest `fetch` **stub** (labeled).

Covered: unauth 401, create scrub, legacy cookie clear, validate/renew/revoke, tamper, cross-user, CSRF, context, accessMode reject, forged asset, multi-session.

Nest authz/rotation continuity covered by Nest+Redis integration (not the Nest stub).

---

## 9. Failure-injection results (M-H1-3)

`playback-renew-continuity.integration.spec.ts` — **real Prisma Nest service + real Redis**:

1. Redis SET skip + abort → old usable  
2. Full prepare→Redis→commit→promote  
3. Promote skip after commit → pending plaintext recovery  
4. Supersede reconcile without stale commit  
5. Pending token rejected before commit  

Plus Nest renew integration: entitlement revoke between prepare/commit, status API, concurrent prepare.

---

## 10. Regression

- No hls.js / Player / media proxy  
- SITE_PROGRESSIVE / SpotPlayer / catalog sanitization not altered by this pass  
- No automatic DX_VOD activation / playbackProvider writes  
- Dev migration only for pending columns (already applied earlier)

---

## 11. Exact commands & exit codes

```text
pnpm --filter @zharfa/web test
→ 5 files, 31/31 passed, exit 0

pnpm --filter @zharfa/api exec vitest run src/vod/session/playback-renew.integration.spec.ts \
  src/vod/session/playback-renew-continuity.integration.spec.ts
→ 2 files, 10/10 passed, exit 0

pnpm --filter @zharfa/api exec vitest run src/vod/session/
→ (session suite; renew+context+crypto+continuity)

pnpm --filter @zharfa/web typecheck → exit 0
pnpm --filter @zharfa/api typecheck → exit 0
pnpm --filter @zharfa/web lint → exit 0 (pre-existing <img> warnings)
pnpm --filter @zharfa/api lint → stub echo (NOT real ESLint success)
```

---

## 12. Remaining risks / not verified

1. **M1** Production dedicated VOD BFF seal secret.  
2. **Redis TLS/AUTH** depends on `REDIS_URL` deployment.  
3. BFF HTTP suite does **not** run real Nest HTTP (transport stub); Nest+Redis continuity is service-level.  
4. Full monorepo `src/vod/**` delivery E2E not re-run in this pass (session-focused).  
5. API lint remains a stub.  
6. Old session remains usable after enrollment loss until expiry (by design of token validate); commit cannot refresh without entitlement.

---

## 13. Request

**Request one final independent, read-only Phase 8.1 acceptance audit.**

**STOP — Phase 8.2 not authorized.**
