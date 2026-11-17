# 03 — Information Architecture (Admin V2)

**Phase:** 1 — UX Architecture  
**Locale:** fa-IR, RTL  
**Base path:** `/admin` (keep; avoid breaking bookmarks)  
**Principle:** Reorganize navigation; do not delete capabilities. Deep-link legacy URLs via redirects where href changes.

## 1. Final navigation tree

Legend: **Perm** = minimum permission family; exact codes in `06-rbac-permission-matrix.md`.

### A. مرکز فرماندهی

| عنوان | Route | Icon concept | Perm |
|--------|-------|--------------|------|
| داشبورد | `/admin` | grid | `dashboard.read` |
| فعالیت لحظه‌ای | `/admin/analytics/realtime` | pulse | `analytics.read` |
| مرکز هشدارها | `/admin/alerts` **(new hub)** | bell | `ops.alerts.read` |
| اقدامات در انتظار | `/admin/inbox` **(new hub)** | inbox | `ops.inbox.read` |

`/admin/alerts` aggregates: VOD alerts, security summary counts, SpotPlayer failures (read APIs already exist).  
`/admin/inbox` aggregates: open tickets, SUBMITTED/UNDER_REVIEW lessons, PENDING withdrawals.

### B. آموزش و کاتالوگ

| عنوان | Route | Perm |
|--------|-------|------|
| دوره‌ها | `/admin/courses` | `courses.read` |
| دسته‌ها | `/admin/categories` | `catalog.read` |
| موضوعات | `/admin/topics` | `catalog.read` |
| مسیرهای یادگیری | `/admin/paths` | `paths.read` |
| مدرسین | `/admin/instructors` | `instructors.read` |
| بازبینی جلسات | `/admin/instructor-sessions` | `instructors.review` |

Curriculum remains inside `/admin/courses/[id]` (workspace tabs) — not a separate top-level “فصل‌ها” list unless volume demands it later.

### C. فروش و مالی

| عنوان | Route | Perm |
|--------|-------|------|
| سفارش‌ها | `/admin/orders` | `orders.read` |
| تراکنش‌ها | `/admin/transactions` **(new view)** | `payments.read` |
| تحلیل درآمد | `/admin/analytics/revenue` | `finance.read` |
| کوپن‌ها | `/admin/coupons` | `coupons.read` |
| تسویه مدرسین | `/admin/instructors` (tab/filter withdrawals) **or** `/admin/settlements` | `finance.settle` |
| درگاه‌های پرداخت | `/admin/payments` | `payments.gateways.manage` |

Prefer `/admin/settlements` as a focused withdrawal queue (data already on instructor APIs) to reduce finance noise on instructor profile.

### D. کاربران و پشتیبانی

| عنوان | Route | Perm |
|--------|-------|------|
| مشتریان | `/admin/customers` | `customers.read` |
| کارکنان و مدیران | `/admin/staff` **(new)** | `staff.read` |
| نقش‌ها و مجوزها | `/admin/roles` **(new)** | `roles.manage` |
| تیکت‌ها | `/admin/tickets` | `tickets.read` |
| اعلان‌ها | `/admin/notifications` **(new, phased)** | `notifications.read` |

Ticket **detail** must move under `/admin/tickets/[id]` (today links to `/dashboard/tickets/:id`).

### E. محتوا و بازاریابی

| عنوان | Route | Perm |
|--------|-------|------|
| محتوا، هدر و فوتر | `/admin/cms` | `cms.update` |
| مقالات | `/admin/journal` | `articles.read` |
| اتوماسیون مقالات | `/admin/journal/automation` | `articles.automate` |
| مرکز سئو | `/admin/seo` | `seo.read` |
| گوگل (GSC/GA4) | `/admin/seo/google` | `seo.google` |

### F. ویدیو و رسانه

| عنوان | Route | Perm |
|--------|-------|------|
| عملیات DX VOD | `/admin/vod-ops` | `vod.ops.read` |
| مهاجرت ویدیو | `/admin/vod-migration` **(new page wiring existing API)** | `vod.migration.manage` |
| اسپات‌پلیر | `/admin/spotplayer` | `spotplayer.manage` |
| کتابخانه رسانه | `/admin/media` **(new, optional P2)** | `media.read` |

### G. گزارش‌ها و تحلیل‌ها

| عنوان | Route | Perm |
|--------|-------|------|
| ترافیک سایت | `/admin/analytics/traffic` | `analytics.read` |
| عملکرد دوره‌ها | `/admin/analytics/courses` | `analytics.read` |
| فروش و درآمد | `/admin/analytics/revenue` | `finance.read` |
| گزارش فعالیت | `/admin/activity` | `audit.read` |

“رفتار کاربران” stays as traffic/realtime until a dedicated cohort model exists — **no fake funnel**.

### H. تنظیمات و زیرساخت

| عنوان | Route | Perm |
|--------|-------|------|
| مرکز تنظیمات | `/admin/settings` | `settings.read` |
| یکپارچه‌سازی‌ها | `/admin/integrations` | `integrations.manage` |
| مرکز امنیت | `/admin/security` | `security.read` |
| سلامت سرویس‌ها | `/admin/health` **(new hub over existing health/vod-ops)** | `ops.health.read` |
| پروفایل مدیر | `/admin/account` | self |

## 2. IA adjustments vs prompt draft

| Prompt idea | Decision |
|-------------|----------|
| Separate “فصل‌ها و جلسات” top-level | **Defer** — keep in course workspace |
| “مدیریت فایل‌های ویدیویی” | Merge into vod-ops + media library P2 |
| “پایش خطاهای پخش” | Inside vod-ops + alerts hub |
| “اعلان‌ها” | New, but Phase 5 after Notification admin API |
| Settlements | Dedicated route recommended |

## 3. Shell layout

```
┌─────────────────────────────────────────────────────────┐
│ Global Header: brand · search · alerts · account        │
├──────────────┬──────────────────────────────────────────┤
│ App Sidebar  │ Breadcrumb                               │
│ (collapsible │ Page Header (title, actions)             │
│  RTL start)  │ Filter Bar (when list)                   │
│              │ Main content (table / workspace / form)  │
│              │                                          │
└──────────────┴──────────────────────────────────────────┘
```

- Desktop: sticky sidebar  
- Mobile: drawer sidebar (existing disinab pattern evolve)  
- Density: compact tables default; comfortable forms

## 4. Redirect / compatibility map

Keep old hrefs working with Next redirects where renamed:

| Old | New |
|-----|-----|
| `/admin/integrations` | stays (also linked from Settings) |
| `/admin/activity` | stays under Reports group |
| `/dashboard/tickets/:id` (admin use) | redirect admins to `/admin/tickets/:id` |

## 5. Instructor portal

`/instructor` remains separate product surface (not inside admin IA). Admin “مدرسین” manages staff-side instructor ops only.
