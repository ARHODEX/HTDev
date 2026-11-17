# Wave 1 — Functional Parity Inventory

**Worktree:** `/Users/dn/Desktop/htdev-admin-v2-wave-1`  
**Branch:** `feat/admin-v2-wave-1`  
**Baseline:** `bbad7dc`

## Preserved routes (unique hrefs in new nav)

All of these remain linked from the Premium sidebar (some appear in multiple groups as deep-links):

- `/admin`
- `/admin/analytics/realtime`
- `/admin/analytics/traffic`
- `/admin/analytics/courses`
- `/admin/analytics/revenue`
- `/admin/courses`
- `/admin/categories`
- `/admin/topics`
- `/admin/paths`
- `/admin/instructors`
- `/admin/instructor-sessions`
- `/admin/orders`
- `/admin/coupons`
- `/admin/payments`
- `/admin/customers`
- `/admin/tickets`
- `/admin/account`
- `/admin/cms`
- `/admin/journal`
- `/admin/journal/automation`
- `/admin/seo`
- `/admin/seo/google`
- `/admin/vod-ops`
- `/admin/spotplayer`
- `/admin/activity`
- `/admin/settings`
- `/admin/integrations`
- `/admin/security`

## Shell changes

| Before | After | Notes |
|--------|-------|-------|
| Public `SiteHeader` above admin | Removed from admin layout | Admin has its own sticky header; storefront header unchanged |
| Flat-ish / older group labels | Eight IA groups (A–H) | Same routes; regrouped labels |
| No Signal Rail | Real Signal Rail | tickets/orders/spotplayer badges + review queue + VOD overview |
| No breadcrumb | Breadcrumb from nav match | |
| No desktop collapse | Collapsible sidebar (localStorage) | Mobile drawer preserved |

## Dashboard data sources (real)

| KPI / block | Source |
|-------------|--------|
| Revenue / paid orders / new users / published courses / open tickets / pending provisioning | `GET /admin/analytics/dashboard` |
| Charts & breakdowns | same |
| Recent activity | `GET /admin/activity` |
| Signal: tickets/orders/spotplayer | `GET /admin/nav-badges` |
| Signal: instructor reviews | `GET /admin/instructor-sessions` |
| Signal: VOD | `GET /admin/vod-ops/overview` (UNKNOWN/UNAVAILABLE if null) |

## Explicitly NOT claimed complete

- Refund entitlement revoke (still open P0)
- RBAC migration
- Fake health greens
- Unverified GA4/GSC metrics
