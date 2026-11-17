# 09 — Implementation Roadmap

**Constraint this delivery:** Phases 0–3 = documentation only (this folder).  
**No production code changes until architecture approval.**

## Phase overview

| Phase | Name | Status now | Exit criteria |
|-------|------|------------|---------------|
| 0 | Technical verification | **Done in docs** | Audit reconciled with source |
| 1 | UX architecture | **Done in docs** | IA + page specs reviewed |
| 2 | Design system | **Done in docs** | Token/component spec approved |
| 3 | Premium UI prototype plan | **Done in docs** | Prototype page list + preview method approved |
| 4 | Core system improvements | Pending approval | RBAC flag + refund revoke + BFF consistency |
| 5 | Module-by-module UI | Pending | Pages migrate to DS without feature loss |
| 6 | Integration / E2E | Pending | Critical flows green on Dev |
| 7 | Production readiness | Pending | Migration/rollback/monitoring checklist |

## Safe execution order (post-approval)

### Wave A — Correctness (P0)
1. Refund access revocation design locked with SpotPlayer API research spike  
2. Implement Enrollment revoke + local license state + reconcile UI  
3. Tests for entitlement after refund  
4. **Rollback:** feature flag off → old status-only refund  

### Wave B — Access control (P0/P1)
1. Additive RBAC schema  
2. OWNER → Super Admin seed  
3. PermissionGuard dual-mode  
4. Staff/Roles UI  
5. **Rollback:** `ADMIN_RBAC_V1=false`

### Wave C — Shell & DS (P1)
1. Extend `@zharfa/ui` / admin DS components  
2. New sidebar IA with redirects  
3. DataTable + FilterBar + PageHeader  
4. Apply to prototype pages only first  

### Wave D — Prototype pages (P1)
Order: **Dashboard → Courses list → Course edit → Orders/Refund → Session review → Roles**  
(Matches business risk and visual coverage.)

### Wave E — Remaining modules (P2)
Tickets detail under admin, VOD migration UI, settlements, transactions, alerts/inbox, CMS FAQ, pagination everywhere.

### Wave F — Hardening (P2–P3)
E2E suite, deprecate duplicate gateway path, monitoring hooks, preview route removal if any.

## Per-change checklist (mandatory)

For every PR after approval:

- [ ] Files impacted listed  
- [ ] DB migration? (additive preferred)  
- [ ] API changed? versioning/compat note  
- [ ] Backward compatibility strategy  
- [ ] Risk + blast radius  
- [ ] Tests added  
- [ ] Acceptance criteria link  
- [ ] Rollback steps  

## What not to do early

- Rewrite all admin pages at once  
- Drop OWNER before staff roles proven  
- Claim SpotPlayer revoke without API proof  
- Add LMS quiz/live/subscription scope  
- Change brand colors without design review  

## Suggested first coding PR (after approval)

**“Admin V2 Wave A spike: refund entitlement revoke (flagged)”**  
Smallest vertical slice proving P0 policy without full UI redesign.
