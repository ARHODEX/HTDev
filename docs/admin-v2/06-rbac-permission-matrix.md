# 06 — RBAC Permission Matrix

**Phase:** 1–4 (design now; implement in Phase 4)  
**Current:** `UserRole.OWNER | STUDENT | INSTRUCTOR` — admin = OWNER only.  
**Goal:** Multiple staff admins with editable roles; API-enforced permissions; audit.

## 1. Recommended data model (new)

```text
AdminPermission { id, key, group, description }  // seeded catalog
AdminRole { id, key, nameFa, description, isSystem, createdAt }
AdminRolePermission { roleId, permissionKey }
AdminStaffMembership { id, userId, roleId, status, createdById, createdAt }
```

- Keep `User.role`:
  - `STUDENT` — storefront
  - `INSTRUCTOR` — instructor portal (unchanged)
  - `OWNER` — **compatibility**: treated as Super Admin during migration; optionally later become a flag `isOwnerBootstrap`
- Staff who are not OWNER gain admin access **only** via `AdminStaffMembership` + permissions.
- Do **not** grant admin by setting `User.role=OWNER` for routine staff.

## 2. Permission catalog (initial)

| Key | Group | Description |
|-----|-------|-------------|
| `dashboard.read` | command | داشبورد |
| `ops.alerts.read` | command | هشدارها |
| `ops.inbox.read` | command | صف اقدامات |
| `ops.health.read` | command | سلامت |
| `analytics.read` | reports | ترافیک/لحظه‌ای/عملکرد |
| `courses.read` | catalog | مشاهده دوره |
| `courses.create` | catalog | ایجاد |
| `courses.update` | catalog | ویرایش |
| `courses.publish` | catalog | انتشار |
| `courses.delete` | catalog | حذف/آرشیو |
| `catalog.read` | catalog | دسته/موضوع |
| `catalog.write` | catalog | ویرایش دسته/موضوع |
| `paths.read` / `paths.write` | catalog | مسیرها |
| `instructors.read` | catalog | مدرسین |
| `instructors.write` | catalog | ایجاد/ویرایش پروفایل |
| `instructors.review` | catalog | بازبینی جلسات |
| `orders.read` | sales | سفارش‌ها |
| `orders.update` | sales | تغییر وضعیت غیر Refund |
| `orders.refund` | sales | تأیید استرداد + revoke |
| `payments.read` | sales | تراکنش‌ها |
| `payments.gateways.manage` | sales | پرچم درگاه |
| `coupons.read` / `coupons.write` | sales | کوپن |
| `finance.read` | sales | درآمد |
| `finance.settle` | sales | تسویه مدرس |
| `customers.read` / `customers.write` | users | مشتریان |
| `tickets.read` / `tickets.reply` / `tickets.manage` | users | تیکت |
| `staff.read` / `staff.write` | users | کارکنان |
| `roles.manage` | users | نقش‌ها |
| `notifications.read` | users | اعلان‌ها |
| `cms.update` | content | CMS |
| `articles.read` / `articles.write` / `articles.automate` | content | مقالات |
| `seo.read` / `seo.google` | content | سئو |
| `vod.ops.read` / `vod.migration.manage` | media | VOD |
| `spotplayer.manage` | media | SpotPlayer |
| `media.read` | media | کتابخانه |
| `settings.read` / `settings.update` / `settings.secrets` | system | تنظیمات |
| `integrations.manage` | system | یکپارچه‌سازی |
| `security.read` | system | امنیت |
| `audit.read` | system | فعالیت |

## 3. Suggested system roles (editable copies allowed)

| Role | Intended perms (summary) |
|------|--------------------------|
| Super Admin | all (maps from OWNER) |
| Operations Manager | dashboard, inbox, alerts, orders.read/update, tickets.*, customers.read, ops.* |
| Education Manager | courses.*, catalog.*, paths.*, instructors.read/review |
| Content Manager | cms, articles.*, seo.read |
| Finance Manager | finance.*, orders.read, orders.refund, payments.*, coupons.*, settlements |
| Instructor Reviewer | instructors.review, courses.read |
| Support Agent | tickets.*, customers.read, orders.read |
| SEO & Marketing | seo.*, articles.*, coupons.read, analytics.read |
| Security Administrator | security.read, audit.read, settings.read, roles.manage (optional split) |

Exact matrix cells to be finalized in implementation spreadsheet seeded from this list.

## 4. Enforcement layers

1. **Nest:** replace bare `OwnerGuard` on admin routes with `PermissionGuard('orders.refund')` (OWNER bypass = all perms during migration).  
2. **Next RSC:** `requirePermission('…')` instead of only `requireOwner`.  
3. **BFF:** same; never trust UI.  
4. **UI:** hide/disable actions; still handle 403/404 consistently.

**Student discovery:** Unauthenticated or STUDENT hitting `/admin` remains **404** (do not reveal admin). Authenticated staff without a permission sees **PermissionDenied** inside shell.

## 5. Migration & rollback

### Forward
1. Migrate schema (additive).  
2. Seed permissions + system roles.  
3. For every `User.role=OWNER`, create Super Admin membership.  
4. Deploy API that treats OWNER **or** Super Admin membership as full access.  
5. Enable staff invites.  
6. Later optionally stop using OWNER for new staff.

### Rollback
- Feature flag `ADMIN_RBAC_V1=false` → revert to OwnerGuard-only.  
- Memberships remain in DB but unused.  
- No destructive drop in first release.

### Safety
- Cannot delete last Super Admin.  
- Cannot escalate self without `roles.manage`.  
- All role changes → `ActivityLog`.

## 6. Impacted files (likely)

- `packages/database/prisma/schema.prisma` + migration  
- `apps/api/src/commerce/roles.guard.ts` → new permission guard module  
- All `@UseGuards(OwnerGuard)` admin controllers  
- `apps/web/components/admin/require-owner.tsx`  
- `apps/web/middleware.ts` (staff cookie/marker strategy)  
- New `/admin/staff`, `/admin/roles` pages  

## 7. Tests required

- Unauthorized staff → denied on refund API  
- Super Admin retains access  
- OWNER without membership still works while flag on (compat)  
- PermissionDenied UI for partial staff  
- Audit entries on role assignment
