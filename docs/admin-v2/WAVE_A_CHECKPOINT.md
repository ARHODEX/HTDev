# Wave A Checkpoint — Refund, Entitlement Revocation & SpotPlayer Reconciliation

**Branch:** `feat/admin-v2-wave-a-refund-entitlement`  
**Worktree:** `/Users/dn/Desktop/htdev-admin-v2-wave-a-refund`  
**Baseline:** `3b6862941942ecebf6578b3a80d5a02bcdb717c4` (Wave 2)  
**Isolated test DB:** `zharfa_wave_a_test` (never `zharfa` / Production)

## Verdict

**Internal Revocation Verified — SpotPlayer Reconciliation Pending**

Internal leftover-Enrollment bypass is fixed. Provider-side SpotPlayer revoke is **not** automated; ops status is honest (`PROVIDER_REVOKE_REQUIRED` → manual verify).

## GO / NO-GO (production integration)

| Gate | Status |
|------|--------|
| Central entitlement closes refund authz gap | **GO** |
| Independent PAID / MANUAL grants preserved | **GO** |
| Playback sessions revoked on access loss | **GO** |
| Financial / payment history preserved | **GO** |
| Ledger reverse idempotent (`refund:{orderId}`) | **GO** (existing keys) |
| SpotPlayer provider revoke proven | **NO-GO** — manual reconcile only |
| Gateway money refund | **NO-GO** — not implemented; UI says so |
| Feature flag rollback restores access | **Must not** — revoked rows stay revoked |

**Production integration stance:** **CONDITIONAL GO** for internal entitlement/refund access side-effects only. Do **not** claim external licenses are revoked.

## Feature flag

`ADMIN_REFUND_REVOKE_V1` (default **on**).  
`false` / `0` / `off` → skips **new** revoke side-effects. Persisted `revokedAt` / `RefundAccessEvent` remain authoritative.

## Rollback

1. **Code:** redeploy prior Wave 2 SHA; do not delete migration columns.  
2. **Feature:** set `ADMIN_REFUND_REVOKE_V1=false` — no automatic un-revoke.  
3. **Business restore:** new PAID order or MANUAL enrollment via admin process.  
4. **Data:** never drop `RefundAccessEvent` / revoke markers to “undo” a refund.

## Changed surfaces (summary)

- Schema + migration `20261118020000_wave_a_refund_entitlement`
- `CourseEntitlementService` + policy (global module)
- Playback / progressive / VOD / progress authz wired to central policy
- Admin PAID→REFUNDED orchestration + order detail access/reconcile UI
- SpotPlayer manual reconcile API + form

## Test evidence (local)

```
vitest (zharfa_wave_a_test): 8 files / 63 tests passed
  - course-entitlement.policy + wave-a.integration
  - playback-authz, progressive-media-authz, vod-entitlement
  - playback-progress.m83-1, instructor-finance.idempotency
  - list-my-free-enrollments
API typecheck: PASS
Web typecheck: PASS
Prisma validate + migrate deploy on zharfa_wave_a_test: PASS
```

## Unresolved risks

1. Legacy `Enrollment.accessSource=UNKNOWN` on paid courses is **denied** without a PAID order (conservative). True MANUAL grants must be labeled `MANUAL`.  
2. SpotPlayer panel may still play previously issued keys until manually reconciled.  
3. Concurrent refund vs re-purchase is race-aware via `accessGeneration`, but extreme timing still depends on DB isolation.  
4. No gateway reverse — do not report money returned.
