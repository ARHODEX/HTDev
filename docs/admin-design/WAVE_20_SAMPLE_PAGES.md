# Wave 20 — Sample Pages (Gate)

**Status: AWAITING USER VISUAL APPROVAL**

Do **not** mass-migrate the remaining admin routes until samples are approved.

## Samples delivered

| # | Routes | Redesign focus |
|---|--------|----------------|
| 1 | `/admin` | Command center layout, metric cards, charts, quick actions |
| 2 | `/admin/orders`, `/admin/orders/[id]` | Status tabs, table surface, order workspace hero |
| 3 | `/admin/courses`, `/admin/courses/[id]` | Publication tabs, course workspace hero |
| 4 | `/admin/analytics/revenue` | Honest finance KPIs + chart containers |
| 5 | `/admin/ai-studio`, `…/articles`, `…/review` | AI product hero + pipeline surfaces |
| 6 | `/admin/staff`, `/admin/roles` | RBAC directory / matrix split surfaces |

## Theme

Light + Dark tokens remapped for `.dx-control`. Toggle in topbar.

## Screenshots

Directory: `docs/admin-design/wave20-screenshots/`

| Evidence | Status |
|----------|--------|
| Authenticated Light/Dark Desktop/Mobile captures | **OPEN / PENDING** |

### Blocker

No isolated Wave 20 QA `.env` was available in-agent without probing secrets. Screenshot PASS cannot be claimed.

### Manual acceptance (required)

1. In this worktree only, configure `.env` with dedicated DB `zharfa_admin_wave20_test`.
2. Start API + Web on dedicated ports (e.g. 4020 / 3020).
3. Login via real OTP as OWNER (and STAFF).
4. Capture for each sample: Light + Dark × Desktop 1440 and Mobile 390 (minimum).
5. Also capture 1280 and 768 for Dashboard + Orders.
6. Drop PNGs into `wave20-screenshots/` using names like `light-1440-dashboard.png`.

## Approval question for user

Approve these sample compositions (Light + Dark) before Phase 5 expands to all 75 routes?
