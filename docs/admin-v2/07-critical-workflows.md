# 07 — Critical Workflows (Admin V2)

**Phase:** 1 design / Phase 4–5 implementation  
**NO FAKE FUNCTIONALITY.**

## 1. Refund → revoke access (P0)

### Target state machine

```
PAID
  → REFUND_REQUESTED   (optional staff request; finance reviews)
  → REFUND_CONFIRMED   (orders.refund permission; financial decision recorded)
  → Order.status = REFUNDED
  → parallel/compensating actions:
        a) Enrollment revoked/deleted for that user+course
        b) SpotPlayer license revoke attempted
        c) Instructor ledger reverseForRefund (existing)
        d) Internal playback entitlement fails closed
  → REFUND_RECONCILE if external revoke pending/failed
```

### Current code (verified)

- Admin can set `OrderStatus.REFUNDED` from `PAID`.
- Calls `instructorFinance.reverseForRefund`.
- **Does not** remove Enrollment.
- **Does not** call any SpotPlayer revoke API (none implemented; adapter only creates licenses via `license/edit/`).

### SpotPlayer revoke capability

| Question | Finding |
|----------|---------|
| Create license in code? | Yes — POST create endpoint |
| Revoke/delete in code? | **No** |
| Official revoke support? | **Not proven in-repo** — must be validated against SpotPlayer docs/API before claiming |

**If external revoke unsupported:**  
- Mark license `REVOKED_LOCAL` / `REVOKE_FAILED_EXTERNAL` honestly  
- Block in-app access via Enrollment removal  
- Surface ops alert for manual panel action  
- Never toast “لایسنس ابطال شد” unless provider confirms

### Idempotency & failure

- Refund confirm idempotent on order id.  
- Enrollment revoke idempotent.  
- License revoke job retryable via BullMQ.  
- Partial failure → order still REFUNDED if finance confirmed, but **reconcile queue** visible in UI.  
- Historical PaymentTransaction / Order rows **never deleted**.

### Audit metadata (no secrets)

`order.refund_confirm`, `enrollment.revoke`, `spotplayer.license_revoke_attempt` with statuses.

### Tests

- Unit: state transitions  
- Integration: PAID → refund → entitlement denied (playback-authz / vod tests pattern)  
- E2E Dev sandbox: UI confirm → API → DB assertions  
- No live Production refunds in automated tests

---

## 2. Paid purchase (existing — preserve)

Checkout → gateway → verify → PAID → enrollment → finance credit → SpotPlayer queue → worker.  
V2 UI only improves observability; do not weaken verify requirement.

## 3. Free access (existing — preserve)

grantFreeAccess → enrollment → DX VOD / progressive.  
Product rule: free courses prefer DX VOD; progressive legacy until migrated.

## 4. Instructor session publish

Upload → process → SUBMITTED → claim → PUBLISHED/REJECTED.  
V2: VideoReviewPanel + clearer asset vs lesson status.  
Clarify unused `APPROVED` enum in implementation notes.

## 5. Multi-admin authorization

Login OTP → session → membership → PermissionGuard → action → ActivityLog.  
Students still 404 on `/admin`.

## 6. Async pattern (all workers)

UI → API → Queue → Worker → persistent status fields → UI poll/refresh.  
Applies to: video jobs, SpotPlayer provision/revoke attempts, content automation.

## 7. Error UX contract

| Condition | UI |
|-----------|-----|
| Network/5xx | Error state + retry |
| Empty list | Empty state |
| Permission | PermissionDenied |
| External revoke failed | Warning banner on order + alerts hub |
| Success | Only after durable write |
