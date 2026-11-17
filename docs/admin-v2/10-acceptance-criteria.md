# 10 — Acceptance Criteria (Admin V2)

## Global (all modules)

- [ ] No operational fake KPIs / mock success toasts  
- [ ] Error ≠ Empty visually and in copy  
- [ ] Mutations require API authorization matching UI  
- [ ] Sensitive actions use ConfirmDialog  
- [ ] RTL Persian layout; money/dates `fa-IR`  
- [ ] WCAG 2.2 AA focus/contrast on new components  
- [ ] Mobile usable for primary actions  
- [ ] ActivityLog for money, roles, secrets, refunds  

## P0 — Refund & access

- [ ] Confirm refund sets Order `REFUNDED`  
- [ ] Enrollment for that course removed or marked revoked  
- [ ] Playback entitlement denies student for that course  
- [ ] SpotPlayer revoke attempted; result stored; failure visible  
- [ ] No success claim if revoke failed without disclosure  
- [ ] Ledger reverse still runs (existing behavior)  
- [ ] Idempotent re-confirm safe  
- [ ] Automated tests cover entitlement denial  

## P0/P1 — RBAC

- [ ] OWNER retains full access after migration  
- [ ] Staff with role can only call permitted APIs  
- [ ] Student still gets 404 for `/admin`  
- [ ] Staff without perm sees PermissionDenied (not silent fail)  
- [ ] Last Super Admin cannot be removed  
- [ ] Flag rollback restores Owner-only gate  

## P1 — Shell & prototype UI

- [ ] Nav groups A–H reachable; no capability removed without redirect  
- [ ] Dashboard KPIs all API-backed  
- [ ] Courses list server-paginated  
- [ ] Course edit shows paid=SpotPlayer / free=DX VOD status honestly  
- [ ] Orders detail exposes refund workflow states  
- [ ] Session review can claim/publish/reject with feedback  

## P2 — Module completeness

- [ ] Tickets admin detail under `/admin/tickets/[id]`  
- [ ] Ticket list shows errors correctly  
- [ ] VOD migration actions available to permitted roles  
- [ ] FAQ editable in CMS  
- [ ] Alerts + Inbox hubs show real counts  

## Phase 6 E2E scenarios (Dev)

1. Paid sandbox purchase → access → admin refund confirm → access denied  
2. Free enroll → DX VOD play (if asset ready)  
3. Instructor submit → admin publish  
4. Support agent replies ticket; finance cannot publish course  
5. Super Admin assigns SEO role; SEO cannot refund  

## Definition of Done for “Premium Admin V2”

IA live + DS components used on ≥ prototype set + P0 refund/RBAC shipped + no critical audit gaps reopened + Prod readiness checklist signed.
