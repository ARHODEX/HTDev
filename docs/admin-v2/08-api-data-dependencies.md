# 08 — API & Data Dependencies

**Phase:** 0–1 mapping for implementation planning

## 1. Domain graph (simplified)

```
User ─┬─ Enrollment ── Course ── Lesson ── VideoAsset (DX VOD)
      ├─ Order ── PaymentTransaction
      │     └─ SpotPlayerLicense
      ├─ Ticket
      └─ InstructorProfile ── Wallet/Ledger/Withdrawal

Course ── SpotPlayerCourseMapping
Course ── CourseInstructor
AdminStaffMembership ── AdminRole ── AdminPermission   [NEW]
RefundReconciliationJob / LicenseRevokeAttempt         [NEW]
```

## 2. Existing Nest admin prefixes (reuse)

| Prefix | Module |
|--------|--------|
| `/admin/*` | AdminController core |
| `/admin/settings` | SystemConfig |
| `/admin/integrations` | Integrations |
| `/admin/seo` | SEO + Google |
| `/admin/security` | Security |
| `/admin/instructors` | Instructor admin |
| `/admin/instructor-sessions` | Review |
| `/admin/vod-ops` | VOD ops |
| `/admin/vod-migration` | Migration |
| `/admin/content-automation` | Automation |
| `/admin/analytics/*` | Analytics |
| `/spotplayer/admin/*` | SpotPlayer |
| `/tickets/admin` | Tickets |
| `/commerce/admin/gateways` | **Deprecate in favor of** `/admin/payments/gateways` |

## 3. New / extended APIs (proposed)

| Endpoint | Purpose | DB change? |
|----------|---------|------------|
| `GET /admin/inbox` | Aggregate pending actions | No (compose) |
| `GET /admin/alerts` | Aggregate alerts | No / light |
| `GET /admin/health` | Compose health | No |
| `GET /admin/transactions` | PaymentTransaction list | No |
| `POST /admin/orders/:id/refund/request` | Request | Maybe status field |
| `POST /admin/orders/:id/refund/confirm` | Confirm + revoke orchestration | Yes (revoke attempts) |
| `GET /admin/orders/:id/refund/status` | Reconcile view | Yes |
| `GET/POST /admin/roles` … | RBAC | Yes |
| `GET/POST /admin/staff` … | Staff membership | Yes |
| `GET/PATCH /admin/tickets/:id` under admin | Ticket detail | No |
| BFF for vod-migration cutover/review | Wire existing Nest | No |

## 4. Backward compatibility

- Keep old list/detail routes.  
- Add fields optionally (`refundState`, `revokeStatus`) without removing enums.  
- Dual-run OwnerGuard OR PermissionGuard behind flag.  
- Deprecate `commerce/admin/gateways` with redirect docs; don’t hard-delete immediately.

## 5. Files likely touched per workstream

| Workstream | Files |
|------------|-------|
| Admin shell UI | `admin-shell.tsx`, `admin-nav.ts`, `admin-nav-icons.tsx`, `globals.css`, new `ds/*` |
| Design system | `packages/ui/*`, tokens.css |
| RBAC | schema, new module `apps/api/src/rbac/`, guards, web requirePermission |
| Refund | `admin.service.ts`, commerce order-status, spotplayer service/adapter, playback-authz tests |
| Tickets UX | tickets BFF + `/admin/tickets/[id]` page |
| VOD migration UI | new page + BFF routes mirroring Nest |
| Inbox/Alerts | analytics.service or new ops.service |

## 6. Worker dependencies

| Queue | Refund impact |
|-------|---------------|
| `zharfa-jobs` | May host license revoke attempts if API exists |
| `zharfa-video` | Unchanged |
| `zharfa-vod-ops` | Alerts feed |
| `zharfa-content` | Unchanged |

## 7. External services

| Service | Admin dependency |
|---------|------------------|
| SpotPlayer | License create known; revoke **TBD externally** |
| Payment gateways | Refund money movement may remain manual; status in-app |
| SMS.ir | OTP only |
| OpenAI | Automation/SEO |
| Google OAuth | SEO hub |
