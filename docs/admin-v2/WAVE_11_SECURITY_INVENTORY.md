# Wave 11 — OWNER Security Inventory & Endpoint→Permission Matrix (APPROVED)

**Status:** APPROVED WITH MANDATORY AMENDMENTS — implementation authorized.  
**Branch / worktree:** `feat/admin-v2-wave-11-rbac`  
**Baseline:** `23c8072` (Wave 10)  
**Feature flag:** `ADMIN_RBAC_V1` — `false`/unset = OWNER-only (legacy). `true` = STAFF+permissions.

---

## 1. Current OWNER security architecture

| Layer | Mechanism | Behavior |
| --- | --- | --- |
| Nest session | `AuthGuard` + `SessionService` | Cookie / Bearer / `x-session-token` |
| Nest admin | `OwnerGuard` (RBAC-aware) | Flag off: OWNER only → 404 others. Flag on: OWNER bypass; active STAFF + `@RequireAdminPermissions`; unclassified → **403 DENY**; strangers → 404 |
| Next layout | `requireAdmin()` | Flag off: OWNER. Flag on: OWNER or Nest `/admin/me/permissions` |
| Next middleware | `middleware.ts` | Hidden `/admin`; OWNER marker; when RBAC on also STAFF via permissions endpoint |
| Next BFF | `proxyAdminJson` + `assertAdminBffAccess` | Nest is source of truth; uploads/cache use permission checks |
| Identity roles | `User.role` | `STUDENT` \| `OWNER` \| `INSTRUCTOR` — **unchanged**; STAFF = `AdminMembership` |

---

## 2. Final Permission IDs (mandatory amendments applied)

Independent pairs (never implied):

- `orders.refund` ⊥ `orders.update`
- `payments.read` ⊥ `payments.settings.manage`
- `coupons.read` ⊥ `coupons.manage`
- `categories.read` ⊥ `categories.manage`
- `topics.read` ⊥ `topics.manage`
- `paths.read` ⊥ `paths.manage`
- `roles.read` ⊥ `roles.manage`
- `automation.manage` ⊥ `automation.run`
- `vod.migration.read` ⊥ `vod.migration.review`
- `vod.retention.purge` — OWNER-only grant + `@AdminOwnerOnly` endpoint
- `courses.write` ⊥ `courses.publish`
- `articles.write` ⊥ `articles.publish`

Full catalog: `apps/api/src/admin-rbac/permission-catalog.ts` (`ownerGrantOnly` marks for v1).

---

## 3. Refund / publish / PAID rules

| Operation | Rule |
| --- | --- |
| `PATCH /admin/orders/:id` → `REFUNDED` | Requires `orders.refund` only (not `orders.update`) |
| Other non-PAID status updates | Requires `orders.update` |
| Manual → `PAID` when RBAC on | **OWNER-only** (entitlement/ledger sensitive) |
| Gateway refund execution | Not implemented; `orders.refund` ≠ gateway refund |
| Course/article upsert touching publish fields | Requires `courses.publish` / `articles.publish` in addition to write |

---

## 4. OWNER & privilege escalation (v1)

1. `User.role === OWNER` ⇒ full access; never locked out by Role UI.
2. STAFF = active `AdminMembership` + roles; never auto-promoted to OWNER.
3. Staff create/update + role mutations: **OWNER-only** in v1.
4. `assertCanGrantPermissions`: cannot grant unheld or `ownerGrantOnly` keys.
5. STAFF cannot edit OWNER or self-escalate via role assignment.
6. Membership disable / permission remove bumps `permissionVersion` — next API call DENY without logout.

---

## 5. Endpoint → permission matrix (Nest) — fail-closed

### 5.1 AdminController `/admin/...`

| Method | Path | Permission |
| --- | --- | --- |
| GET | analytics/dashboard | `dashboard.read` |
| GET | analytics/courses | `analytics.read` |
| GET | analytics/revenue | `analytics.revenue.read` |
| GET | nav-badges | any admin member (counts filtered by perm) |
| GET | activity | `activity.read` |
| GET | courses, courses/:id | `courses.read` |
| POST/PATCH | courses | `courses.write` (+ publish if fields touch publication) |
| DELETE | courses/:id | `courses.delete` |
| POST/PATCH/DELETE | modules, lessons | `courses.write` |
| GET | categories* | `categories.read` |
| POST/PATCH/DELETE | categories* | `categories.manage` |
| GET | topics* | `topics.read` |
| POST/PATCH/DELETE | topics*, topic-relations | `topics.manage` |
| GET | orders*, orders/:id | `orders.read` |
| GET | transactions | `transactions.read` |
| PATCH | orders/:id | branching: refund / update / PAID OWNER-only |
| POST | orders/:id/retry-license | `spotplayer.retry` |
| POST | spotplayer-licenses/:id/reconcile | `spotplayer.reconcile` |
| GET | customers* | `customers.read` |
| PATCH | customers/:id | `customers.manage` |
| GET | coupons* | `coupons.read` |
| POST/PATCH/DELETE | coupons* | `coupons.manage` |
| GET | payments/gateways | `payments.read` \| `payments.settings.manage` |
| PATCH | payments/gateways | `payments.settings.manage` |
| GET | articles* | `articles.read` |
| POST/PATCH | articles | `articles.write` (+ publish) |
| DELETE | articles/:id | `articles.delete` |
| GET | paths*, steps | `paths.read` |
| POST/PATCH/DELETE | paths*, steps | `paths.manage` |
| GET | cms/* | `cms.read` |
| PATCH/POST/DELETE | cms/* | `cms.manage` |

### 5.2 Instructors / tickets / finance

| Method | Path | Permission |
| --- | --- | --- |
| GET | admin/instructors, options, :id | `instructors.read` |
| POST/PATCH/DELETE | instructors, assignments | `instructors.manage` |
| GET | withdrawals | `instructor_finance.read` \| `instructor_withdrawals.manage` |
| POST | withdrawals approve/reject/mark-paid | `instructor_withdrawals.manage` |
| GET | instructor-sessions* | `instructor_sessions.read` |
| POST | claim, review | `instructor_sessions.review` |
| GET | tickets/admin* | `tickets.read` |
| POST | tickets/admin/:id/reply | `tickets.reply` |
| PATCH | tickets/admin/:id/status | `tickets.manage` |

### 5.3 Settings / security / integrations / SEO / automation / analytics

| Path family | Permission |
| --- | --- |
| admin/settings GET* | `settings.read` |
| admin/settings PATCH, POST test | `settings.manage` |
| admin/security/* | `security.read` |
| admin/integrations GET | `integrations.read` |
| admin/integrations POST* | `integrations.manage` |
| admin/seo GET* | `seo.read` |
| admin/seo POST*, google/* | `seo.manage` |
| content-automation status/keywords | `automation.read` |
| content-automation run | `automation.run` |
| admin/analytics/realtime\|traffic | `analytics.read` |
| commerce admin/gateways GET | `payments.read` \| settings |
| commerce admin/gateways PATCH | `payments.settings.manage` |

### 5.4 VOD / SpotPlayer

| Path | Permission |
| --- | --- |
| admin/vod-ops GET* | `vod.read` |
| admin/vod-ops/retention/purge | `vod.retention.purge` + OWNER-only |
| admin/video-assets/:id/process | `vod.retry` \| `vod.manage` |
| admin/video-jobs/:id GET | `vod.read` |
| admin/video-jobs/:id/cancel | `vod.manage` |
| vod-migration inventory/readiness | `vod.migration.read` \| review |
| video-assets review | `vod.migration.review` |
| cutover / rollback | `vod.migration.cutover` / `.rollback` |
| spotplayer admin GET* | `spotplayer.read` |
| spotplayer config/mappings write | `spotplayer.manage` |
| licenses retry | `spotplayer.retry` |

### 5.5 Staff / roles / me

| Path | Permission |
| --- | --- |
| GET admin/me/permissions | any admin member |
| GET admin/staff | `staff.read` |
| POST/PATCH admin/staff | `staff.manage` (OWNER-only enforce in service) |
| GET admin/roles, catalog | `roles.read` \| `roles.manage` |
| POST/PATCH/DELETE roles, seed | `roles.manage` (OWNER-only mutations) |

### 5.6 Web-only BFF

| Path | Permission |
| --- | --- |
| /api/admin/uploads/* | `uploads.manage` |
| /api/admin/cache/purge | `cache.purge` |

Unclassified Nest admin handlers with OwnerGuard + RBAC on → **403 `ADMIN_ENDPOINT_UNCLASSIFIED`**.

---

## 6. Field-level protection

- Dashboard revenue: `analytics.revenue.read` (not implied by `dashboard.read`)
- Nav badges: filtered per domain permission
- Instructor finance / withdrawals: separate permissions
- Integration/settings secrets: manage perms; values remain masked in services
- SpotPlayer license list: `spotplayer.read` only

---

## 7. Implementation map

| Piece | Location |
| --- | --- |
| Prisma models | `AdminMembership`, `AdminRole`, `AdminPermission`, joins, `AdminAuthzAudit` |
| Migration | `packages/database/prisma/migrations/20261118093000_admin_rbac_v1` |
| Catalog / flag | `apps/api/src/admin-rbac/permission-catalog.ts` |
| Authz + OwnerGuard | `admin-authorization.service.ts`, `owner.guard.ts` |
| Staff / roles UI | `/admin/staff`, `/admin/roles` |

---

## 8. Restrictions (unchanged)

No remote push · No Production migration/deploy · No destructive git · No auto OWNER promotion · No frontend-only auth · No second admin app.
