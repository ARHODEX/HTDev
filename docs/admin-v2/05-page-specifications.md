# 05 — Page Specifications (Admin V2)

**Phase:** 1–3  
**Convention:** Each spec lists purpose, actors, data, layout, actions, API, states, mobile, acceptance.  
**Rule:** Numbers only from real APIs; no hardcoded KPIs.

---

## Prototype set (start implementation here)

### P-01 داشبورد — `/admin`

1. **هدف:** مرکز تصمیم روزانه  
2. **کاربران:** `dashboard.read`  
3. **داده:** `GET /admin/analytics/dashboard`, nav badges, optional inbox counts (tickets open, sessions queue, withdrawals pending, vod alerts)  
4. **سلسله‌مراتب:** (1) بازه تاریخ (2) KPI ردیف فروش/سفارش/دانشجو (3) صف اقدامات (4) نمودارها (5) فعالیت اخیر  
5. **Layout:** PageHeader + FilterBar(date) + KPI row + 2-col (charts | action queue) + activity  
6. **کامپوننت‌ها:** KpiStat, ChartFrame, DataTable compact, StatusPill  
7. **عملیات:** لینک به inbox items؛ بدون mutation روی داشبورد  
8. **فرم:** فقط date range  
9. **فیلتر/صفحه:** date only  
10. **API:** existing analytics + compose read endpoints for inbox  
11. **States:** loading skeletons; error Notice; empty charts EmptyState  
12. **حساس:** —  
13. **موبایل:** KPI 2-col؛ charts stack  
14. **پذیرش:** هر KPI منبع API دارد؛ کلیک صف به صفحه درست می‌رود  
15. **وابستگی:** AnalyticsService؛ optional new aggregate endpoint

### P-02 فهرست دوره‌ها — `/admin/courses`

1. هدف: کشف و مدیریت کاتالوگ  
2. Perm: `courses.read`  
3. داده: `GET /admin/courses?q&page&pageSize&status`  
4. سلسله: جستجو → فیلتر انتشار/offer → جدول → CTA ایجاد  
5. Layout: PageHeader(اقدام: دوره جدید) + FilterBar + DataTable  
6. کامپوننت‌ها: DataTable, StatusPill (publication/offer/provider)  
7. عملیات: باز کردن، ایجاد؛ bulk archive later  
8. اعتبارسنجی: —  
9. **صفحه‌بندی سرور اجباری**  
10. API: موجود؛ UI باید page را مصرف کند  
11. States: error ≠ empty  
12. —  
13. افقی scroll جدول در sm  
14. پذیرش: صفحه ۲ داده صفحه ۱ را تکرار نکند  
15. `lib/admin.ts` fetchAdminCourses

### P-03 ویرایش دوره — `/admin/courses/[id]`

1. هدف: metadata + curriculum + notes + playback provider clarity  
2. Perm: `courses.update` / `courses.publish`  
3. داده: `GET /admin/courses/:id` + categories/topics/instructors  
4. Tabs: مشخصات | سرفصل | یادداشت خرید | رسانه/پخش  
5. Layout: workspace tabs (evolve CourseWorkspaceTabs)  
6. VideoReview/MediaPreview for lesson assets  
7. Save/Publish/Unpublish با Confirm روی publish  
8. Validation server DTOs already  
9. —  
10. PATCH courses/modules/lessons APIs  
11. Unsaved warning  
12. Publish confirmation  
13. Tabs → accordion on mobile  
14. پذیرش: paid course shows SpotPlayer mapping status; free shows DX VOD readiness without fake “ready”  
15. spotplayer mappings + vod asset status

### P-04 سفارش‌ها — `/admin/orders` + `/admin/orders/[id]`

1. هدف: پیگیری پرداخت و Refund امن  
2. Perm: `orders.read`; mutations `orders.update` / `orders.refund`  
3. داده: list/detail APIs  
4. Detail: order facts → payments timeline → licenses → refund panel  
5. Layout: split header status + timeline + side actions  
6. ConfirmDialog چندمرحله‌ای Refund  
7. Actions: تغییر وضعیت محدود؛ شروع RefundRequest؛ Retry license (PAID only)  
8. Refund: دلیل اجباری؛ تفکیک Request vs Confirmed  
9. Filters: status, licenseStatus, q + pagination  
10. Extend API for refund workflow (see 07)  
11. Never success toast if revoke failed  
12. Double-confirm refund  
13. —  
14. پذیرش: پس از Confirm، enrollment قطع و license revoke attempted با وضعیت قابل مشاهده  
15. Order, Enrollment, SpotPlayerLicense, InstructorFinance

### P-05 بازبینی جلسات — `/admin/instructor-sessions`

1. هدف: تصمیم روی محتوای مدرس  
2. Perm: `instructors.review`  
3. Queue API موجود  
4. List + Drawer/Panel با VideoReviewPanel  
5. Claim → Approve/Publish یا Reject + note  
6. Confirm on publish  
7. —  
8. —  
9. Filter by status  
10. existing instructor-sessions APIs  
11. Empty queue state  
12. —  
13. Video player full width mobile  
14. پذیرش: وضعیت درس بعد از عمل با refresh درست است؛ APPROVED enum usage clarified in impl  
15. Lesson + VideoAsset

### P-06 نقش‌ها و مجوزها — `/admin/roles` (new)

1. هدف: تعریف نقش و تخصیص به کارکنان  
2. Perm: `roles.manage` (Super Admin only initially)  
3. New tables Role/Permission/AdminMembership  
4. List roles → detail permission matrix → assign users  
5. Danger zone: cannot remove last Super Admin  
6. ConfirmDialog  
7. —  
8. Validation: unique role key  
9. Search staff  
10. New admin RBAC APIs  
11. —  
12. Changing own role blocked  
13. —  
14. پذیرش: API rejects unauthorized; UI matches; OWNER migrates to Super Admin  
15. See 06

---

## Remaining pages (condensed)

| Page | Key UX notes | API |
|------|--------------|-----|
| Realtime / Traffic / Course perf / Revenue | Date filters; honest empty; export CSV server-side later | existing analytics |
| Categories / Topics / Paths / Journal | Standard DataTable CRUD; pagination | AdminController |
| Automation | Show env vs DB source; restart-required badges | content-automation |
| CMS | Keep editors; add FAQ section | cms + faq |
| Customers | CRM tabs; pagination; export | customers |
| Instructors / Settlements | Wallet KPIs; withdrawal actions | instructors |
| Coupons | CRUD | coupons |
| Payments | Flags only; secrets env; link Settings | gateways |
| Tickets | Fix error masking; admin detail route | tickets |
| SpotPlayer | License table + revoke/reconcile status | spotplayer admin |
| VOD ops / migration | Wire cutover UI; fail-closed messages | vod-ops + migration |
| SEO / Google | Keep; polish | seo |
| Settings / Integrations / Security / Activity / Account | Settings center remains hub | system-config etc. |
| Alerts / Inbox / Health / Staff / Transactions | New hubs composing existing reads | compose endpoints |

---

## Global UX rules (all pages)

- **Loading:** skeleton matching layout, not blank  
- **Error:** Notice tone error with retry  
- **Empty:** illustration-free short Persian copy + primary action if any  
- **Success:** toast only after confirmed persistence  
- **Permissions:** hide actions user cannot do; API still enforces  
- **Sensitive:** refund, role change, secret replace, license revoke → ConfirmDialog  
- **Money:** تومان، جداکننده هزارگان  
- **IDs/secrets:** mono + mask
