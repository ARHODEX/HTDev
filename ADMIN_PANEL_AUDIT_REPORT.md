# گزارش ممیزی و کشف پنل مدیریت DXCode / Zharfa

| فیلد | مقدار |
|------|--------|
| تاریخ ممیزی | ۲۰۲۶-۱۱-۱۷ |
| محدوده | سورس‌کد مونوریپوی `/Users/dn/Desktop/htdev` (خواندن‌محور) |
| حالت | Discovery / Technical Audit — **بدون پیاده‌سازی، بدون تغییر کد، بدون Migration اجرایی در این مرحله** |
| محدودیت UI زنده | مرورگر اتوماسیون در محیط موجود است، اما ورود به `/admin` بدون اعتبار OWNER انجام نشد؛ رفتار بصری زنده **قابل تأیید نبود** |
| اسرار | هیچ secret / token / PII واقعی در این گزارش نیست |

**راهنمای وضعیت قابلیت‌ها**

| وضعیت | معنا |
|--------|------|
| `VERIFIED_WORKING` | شواهد اجرایی/تست معتبر برای رفتار واقعی |
| `IMPLEMENTED_NOT_TESTED` | پیاده‌سازی کامل‌نما در کد؛ در این ممیزی اجرا/تأیید زنده نشد |
| `PARTIALLY_IMPLEMENTED` | بخشی ناقص یا ناپیوسته |
| `UI_ONLY` | UI بدون عملیات کامل |
| `MOCK_DATA` | داده نمایشی |
| `BROKEN` | خرابی با شواهد |
| `NOT_IMPLEMENTED` | پیاده‌سازی نشده |
| `UNKNOWN` | شواهد ناکافی |

> وجود صفحه/Endpoint/مدل به‌تنهایی به معنی کارکرد صحیح نیست. در این ممیزی اکثر وضعیت‌ها `IMPLEMENTED_NOT_TESTED` هستند مگر اینکه تست واحد/یکپارچهٔ مستند در ریپو یا منطق fail-closed صریح، اعتماد بیشتری بدهد.

---

## REPORT 01 — Executive Summary

### معماری فعلی
مونوریپوی **pnpm + Turborepo** با سه اپلیکیشن اجرایی:

- `apps/web` — Next.js 15 / React 19 (سایت عمومی + پنل OWNER + پورتال مدرس)
- `apps/api` — NestJS 11 (دامنه کسب‌وکار، پرداخت، VOD، ادمین)
- `apps/worker` — پردازش صف BullMQ (ترنسکود ویدیو، provisioning اسپات‌پلیر)
- `packages/database` — Prisma 6 روی PostgreSQL
- `packages/ui` — کامپوننت‌های `@zharfa/ui`
- Redis برای صف/نرخ‌محدود؛ استقرار Prod با `docker-compose.prod.yml`

پنل مدیریت در مسیر `/admin` با قفل سه‌لایه OWNER (`middleware` + `requireOwner` + Nest `OwnerGuard`) ساخته شده و منوی آن در `apps/web/components/admin/admin-nav.ts` تعریف می‌شود (~۲۸ آیتم منو + ~۱۷ مسیر جزئیات خارج از منو).

### آمادگی برای توسعه
**متوسط رو به بالا برای یک LMS فروش‌محور ویدیویی** — هستهٔ فروش، کاتالوگ، CMS، تیکت، مدرس/کیف‌پول، VOD امن، اسپات‌پلیر، سئو و مرکز تنظیمات در کد وجود دارد. آمادگی برای «پنل جامع LMS کلاسیک» (آزمون، گواهی، اشتراک، RBAC چندنقشی) **پایین** است چون مدل دامنه آن‌ها غایب است.

### نقاط قوت
1. جداسازی نقش OWNER با obfuscation به‌صورت 404 (نه افشای 403)
2. پرداخت با verify واقعی درگاه (نه موفقیت ساختگی) و idempotency تراکنش
3. معماری VOD نسبتاً بالغ با تست‌های زیاد و fail-closed
4. Audit (`ActivityLog`) روی بسیاری از mutationهای ادمین
5. مرکز تنظیمات یکپارچه + inventory مستند پیکربندی

### نقاط ضعف
1. RBAC فقط سه نقش ثابت؛ بدون مجوز عملیات‌محور/نقش سفارشی
2. بسیاری از لیست‌های ادمین pagination سمت UI ندارند (با وجود `total` در API)
3. شکاف BFF برای بخش‌هایی از VOD migration و FAQ CMS
4. بازپرداخت بدون reverse درگاه و بدون لغو خودکار Enrollment در مسیرهای ردیابی‌شده
5. ایمیل/SMTP و MinIO اپلیکیشنی هنوز پیاده‌سازی نشده‌اند

### پنج ریسک اصلی
1. **دسترسی پس از REFUNDED** — وضعیت سفارش عوض می‌شود؛ لغو ثبت‌نام خودکار در مسیر ادمین تأیید نشد
2. **دوگانگی مسیر درگاه** — `/admin/payments/gateways` و `/commerce/admin/gateways`
3. **ناهماهنگی obfuscation** — بعضی BFFها (SpotPlayer/tickets) به‌جای 404، 401 می‌دهند
4. **VOD migration بدون BFF کامل** — cutover/review در Nest هست؛ سطح UI/BFF ناقص
5. **اتکای سنگین به OWNER واحد** — single point of admin؛ بدون MFA اختصاصی ادمین در مدل

### پنج اولویت ضروری (پیش از بازطراحی گسترده)
1. تثبیت سیاست Refund ↔ Enrollment ↔ Playback (تصمیم کسب‌وکار + تست)
2. تکمیل/یکدست‌سازی Admin API surface و pagination
3. پوشش تست E2E غیرمخرب برای گردش‌های خرید/بازبینی/تیکت
4. یکدست‌سازی منو و هاب تنظیمات/یکپارچه‌سازی/پرداخت
5. بستن شکاف‌های امنیتی جزئی BFF و مستندسازی Production readiness

---

## REPORT 02 — Technology & Architecture

### جدول تکنولوژی

| لایه | تکنولوژی | نسخه (از package.json) | شواهد |
|------|-----------|-------------------------|--------|
| Frontend | Next.js App Router | `^15.3.3` | `apps/web/package.json` |
| UI lib | React / React DOM | `^19.1.0` | همان |
| Design system | `@zharfa/ui` + `globals.css` (admin/disinab) | workspace | `packages/ui`, `apps/web/app/globals.css` |
| Backend | NestJS | `^11.1.3` | `apps/api/package.json` |
| ORM / DB | Prisma + PostgreSQL | Prisma `^6.9.0` | `packages/database` |
| Queue | BullMQ + Redis/ioredis | bullmq `^5.53.0` | api/worker |
| Auth | Session cookie hashed + OTP phone | — | `identity/*` |
| State | بدون Redux/Zustand؛ RSC + client islands + `authFetch` | — | الگوی صفحات ادمین |
| Payments | ZarinPal, AqayePardakht | — | `commerce/gateways/*` |
| SMS | SMS.ir Verify | — | `sms-ir-messaging.provider.ts` |
| Email | Console log only | — | همان + registry `not_implemented` |
| Video | DX VOD (local FS) + SpotPlayer + progressive | — | `vod/*`, `spotplayer/*` |
| AI | OpenAI via Integrations | — | `integrations`, `ai/*` |
| Analytics | First-party `AnalyticsEvent` + SEO/Google OAuth | — | `analytics/*`, `seo/*` |
| Deploy | Docker Compose prod (web/api/worker/postgres/redis) | — | `docker-compose.prod.yml` |
| Staging | اختصاصی در کد دیده نشد | — | `UNKNOWN` / docs فقط اشاره کلی |

### ساختار پوشه‌های مهم

```
htdev/
  apps/web/          # Next: site + /admin + /instructor + BFF /api
  apps/api/          # Nest domain modules
  apps/worker/       # BullMQ consumers
  packages/database/ # Prisma schema + migrations
  packages/ui/       # shared UI
  packages/config/   # production env assert
  docs/              # architecture/security/admin docs
  deploy/nginx/      # reverse proxy snippets
```

### مدل دسترسی ادمین
- UI: `apps/web/app/admin/layout.tsx` → `requireOwner()`
- API: `@UseGuards(OwnerGuard)` → نقش غیر OWNER = `NotFoundException`
- نقش‌ها در Prisma: `STUDENT | OWNER | INSTRUCTOR` فقط

### سرویس‌های صف
- `zharfa-video` — ترنسکود
- `zharfa-jobs` — SpotPlayer provisioning
- `zharfa-content` — اتوماسیون مقاله
- `zharfa-vod-ops` — retention

---

## REPORT 03 — Admin Feature Audit

### A) نمای کلی و تحلیل‌ها

| ماژول | مسیر UI | وضعیت | API | منبع داده | شواهد | مشکلات | اولویت |
|--------|---------|--------|-----|-----------|--------|---------|--------|
| داشبورد | `/admin` | `IMPLEMENTED_NOT_TESTED` | `GET /admin/analytics/dashboard` | Prisma aggregates | `admin/page.tsx`, `AnalyticsService.dashboard` | بازه تاریخ دارد؛ تأیید زنده نشد | P2 |
| فعالیت لحظه‌ای | `/admin/analytics/realtime` | `IMPLEMENTED_NOT_TESTED` | `GET /admin/analytics/realtime` | `AnalyticsSession/Event` | `analytics.controller.ts`, `RealtimeRefresh` | polling کلاینت؛ اجرای زنده تأیید نشد | P2 |
| ترافیک سایت | `/admin/analytics/traffic` | `IMPLEMENTED_NOT_TESTED` | `GET /admin/analytics/traffic` | first-party analytics | `traffic/page.tsx` | محدودیت‌های محصول در UI اعلام شده | P2 |
| عملکرد دوره‌ها | `/admin/analytics/courses` | `IMPLEMENTED_NOT_TESTED` | `GET /admin/analytics/courses` | Order/Course | `course-performance.ts` + spec | CSV export سمت کلاینت | P2 |
| تحلیل درآمد | `/admin/analytics/revenue` | `IMPLEMENTED_NOT_TESTED` | `GET /admin/analytics/revenue` | Order PAID/REFUNDED | `revenue-analytics.ts` + spec | درآمد خالص درگاه/مالیات جدا نیست | P1 |

### B) کاتالوگ و محتوا

| ماژول | مسیر UI | وضعیت | API | منبع داده | شواهد | مشکلات | اولویت |
|--------|---------|--------|-----|-----------|--------|---------|--------|
| دوره‌ها | `/admin/courses` (+new/[id]) | `IMPLEMENTED_NOT_TESTED` | `/admin/courses` CRUD + modules/lessons | Prisma Course | `AdminService.upsertCourse` | pagination UI ندارد | P1 |
| دسته‌ها | `/admin/categories` | `IMPLEMENTED_NOT_TESTED` | `/admin/categories` | Category | admin.service | — | P2 |
| موضوعات | `/admin/topics` | `IMPLEMENTED_NOT_TESTED` | `/admin/topics` + relations | Topic graph | topic specs | — | P2 |
| مقالات | `/admin/journal` | `IMPLEMENTED_NOT_TESTED` | `/admin/articles` | Article | upsertArticle | — | P2 |
| اتوماسیون مقالات | `/admin/journal/automation` | `PARTIALLY_IMPLEMENTED` | `/admin/content-automation/*` | ContentKeyword/Run + AI | content-automation.service | وابسته به OpenAI؛ cron نیاز restart | P2 |
| مسیرهای یادگیری | `/admin/paths` | `PARTIALLY_IMPLEMENTED` | `/admin/paths` + steps | LearningPath | schema بدون progress دانشجو | پیشرفت مسیر ثبت نمی‌شود | P2 |
| CMS هدر/فوتر/خانه | `/admin/cms` | `IMPLEMENTED_NOT_TESTED` | `/admin/cms/home|footer|paths` | Cms* | editor forms | FAQ API بدون UI وب | P2 |
| FAQ CMS | — (بدون صفحه اختصاصی) | `PARTIALLY_IMPLEMENTED` | `/admin/cms/faq` Nest | CmsFaqItem | admin.controller | BFF/UI پیدا نشد | P3 |

### C) فروش و مالی

| ماژول | مسیر UI | وضعیت | API | منبع داده | شواهد | مشکلات | اولویت |
|--------|---------|--------|-----|-----------|--------|---------|--------|
| سفارش‌ها | `/admin/orders` | `IMPLEMENTED_NOT_TESTED` | `/admin/orders` GET/PATCH + retry-license | Order/Payment/License | admin.service updateOrderStatus | refund بدون gateway reverse | P0 |
| مشتریان | `/admin/customers` | `IMPLEMENTED_NOT_TESTED` | `/admin/customers` | User+orders | CRM tabs | export CSV کلاینتی | P2 |
| مدرسین | `/admin/instructors` | `IMPLEMENTED_NOT_TESTED` | `/admin/instructors/*` | Instructor* | instructor-admin | — | P1 |
| کوپن‌ها | `/admin/coupons` | `IMPLEMENTED_NOT_TESTED` | `/admin/coupons` | Coupon | coupon-math.spec | — | P2 |
| درگاه‌های پرداخت | `/admin/payments` | `IMPLEMENTED_NOT_TESTED` | `/admin/payments/gateways` | PaymentGatewaySetting + env secrets | commerce + admin | مسیر تکراری commerce/admin | P1 |

### D) پشتیبانی و پخش

| ماژول | مسیر UI | وضعیت | API | منبع داده | شواهد | مشکلات | اولویت |
|--------|---------|--------|-----|-----------|--------|---------|--------|
| تیکت‌ها | `/admin/tickets` | `PARTIALLY_IMPLEMENTED` | `/tickets/admin` | Ticket | tickets.service | خطای fetch به empty تبدیل می‌شود؛ جزئیات در `/dashboard/tickets/:id` | P1 |
| بازبینی جلسات مدرس | `/admin/instructor-sessions` | `IMPLEMENTED_NOT_TESTED` | `/admin/instructor-sessions` | LessonReviewStatus | instructor-content.service | enum APPROVED در اپ استفاده نشده | P1 |
| SpotPlayer | `/admin/spotplayer` | `IMPLEMENTED_NOT_TESTED` | `/spotplayer/admin/*` | SpotPlayer* | spotplayer.service | env key اولویت دارد | P1 |
| VOD Ops | `/admin/vod-ops` | `IMPLEMENTED_NOT_TESTED` | `/admin/vod-ops/*` | VodOps* + health | vod-ops | UI migration ناقص نسبت به Nest | P1 |
| پخش اختصاصی رایگان/DX | (سایت + entitlement) | `IMPLEMENTED_NOT_TESTED` | playback/VOD APIs | DX_VOD / progressive | playback-authz + vod tests زیاد | اجرای زنده ادمین نیست | P1 |

### E) سئو و سیستم

| ماژول | مسیر UI | وضعیت | API | منبع داده | شواهد | مشکلات | اولویت |
|--------|---------|--------|-----|-----------|--------|---------|--------|
| مرکز سئو | `/admin/seo` | `IMPLEMENTED_NOT_TESTED` | `/admin/seo/*` | Course/Article + heuristics | seo.service | analyze بدون LLM | P2 |
| گوگل GSC/GA4 | `/admin/seo/google` | `PARTIALLY_IMPLEMENTED` | `/admin/seo/google/*` | IntegrationCredential | google-connect | اتصال کامل metrics وابسته به OAuth | P2 |
| مرکز تنظیمات | `/admin/settings` | `IMPLEMENTED_NOT_TESTED` | `/admin/settings` | SystemConfigEntry + domain | system-config + crypto specs | ایمیل not_implemented | P1 |
| مرکز امنیت | `/admin/security` | `IMPLEMENTED_NOT_TESTED` | `/admin/security/*` | SecurityEvent | security.service | فقط مشاهده | P2 |
| یکپارچه‌سازی‌ها | `/admin/integrations` | `IMPLEMENTED_NOT_TESTED` | `/admin/integrations` | IntegrationCredential | integrations.service | Anthropic stub | P2 |
| گزارش فعالیت | `/admin/activity` | `IMPLEMENTED_NOT_TESTED` | `/admin/activity` | ActivityLog | AuditService | بدون pagination UI | P2 |
| پروفایل مدیر | `/admin/account` | `IMPLEMENTED_NOT_TESTED` | profile settings shared | User | account page | — | P3 |

### قابلیت‌های کشف‌شدهٔ اضافه‌بر فهرست اولیه کاربر
- `/admin/settings` مرکز تنظیمات
- پورتال `/instructor/*` (overview/courses/wallet/withdrawals)
- Uploadهای ادمین `/api/admin/uploads/*`
- Cache purge `/api/admin/cache/purge`
- VOD migration Nest (`/admin/vod-migration/*`) بدون UI کامل
- Video processing Nest (`/admin/video-assets|video-jobs`)
- Waitlist برای COMING_SOON در مدل Course

---

## REPORT 04 — Answers to 22 Questions

### Q01 — تکنولوژی‌ها
- **پاسخ:** Frontend Next 15 + React 19؛ Backend Nest 11؛ DB PostgreSQL + Prisma 6؛ Queue BullMQ/Redis؛ Worker جدا.
- **شواهد:** `apps/web/package.json`, `apps/api/package.json`, `packages/database/package.json`, `docker-compose*.yml`
- **اطمینان:** زیاد
- **نامشخص:** نسخه دقیق قفل‌شدهٔ production image tags
- **ریسک:** —
- **پیشنهاد:** جدول SBOM نسخه‌ها برای release
- **کسب‌وکار:** —

### Q02 — دسترسی سورس برای بررسی
- **پاسخ:** سورس web/api/worker/database/ui/config/docs/compose در workspace موجود است. `.env` واقعی وجود دارد ولی خوانده نشد. Staging جدا و Production live در این ممیزی در دسترس قرار نگرفت. UI ادمین بدون لاگین OWNER مشاهده نشد.
- **شواهد:** ساختار ریپو؛ محدودیت‌های این پرامپت
- **اطمینان:** زیاد
- **نامشخص:** داده واقعی DB، وضعیت سرویس‌های خارجی زنده
- **ریسک:** شکاف بین «کد» و «عملیات واقعی»
- **پیشنهاد:** محیط Dev ثابت + seed برای ممیزی اجرایی بعدی
- **کسب‌وکار:** دسترسی به staging؟ `NEEDS_BUSINESS_DECISION`

### Q03 — عملیاتی / ناقص / نمایشی
- **پاسخ:** عملیاتی‌نما در کد: کاتالوگ، سفارش، پرداخت adapters، کوپن، تیکت، مدرس/مالی، VOD، SpotPlayer، CMS اصلی، آنالیتیکس first-party، تنظیمات. ناقص: FAQ UI، VOD migration UI/BFF، email، S3 wiring، Anthropic، pagination لیست‌ها، refund کامل. نمایشی/ساختگی عمدی برای پرداخت/لایسنس در prod ممنوع است (`PAYMENT_MOCK_HOOKS` fail در prod assert).
- **شواهد:** inventory config، commerce/spotplayer comments، system-config registry
- **اطمینان:** متوسط تا زیاد (کد)، کم برای runtime
- **معماری‌نیاز:** RBAC، refund policy، یکپارچه‌سازی منو/settings، LMS آموزشی کلاسیک اگر هدف باشد
- **کسب‌وکار:** دامنه محصول هدف LMS کامل یا فروش ویدیو؟ `NEEDS_BUSINESS_DECISION`

### Q04 — انواع دوره
- **پاسخ:** مدل‌های تجاری: `FREE`, `PAID`, `PRE_SALE`, `COMING_SOON`. انتشار: `DRAFT|PUBLISHED|UNPUBLISHED|ARCHIVED`. پخش: SpotPlayer / progressive / DX_VOD. **زنده/وبینار/حضوری/ترکیبی در schema نیست.**
- **شواهد:** `CourseOfferKind`, `VideoPlaybackProvider` در schema
- **اطمینان:** زیاد
- **نامشخص:** برنامه آینده برای live
- **ریسک:** انتظار اشتباه ذی‌نفعان از «LMS همه‌کاره»
- **پیشنهاد:** در PRD صریح «async VOD + external player»
- **کسب‌وکار:** آیا live لازم است؟ `NEEDS_BUSINESS_DECISION`

### Q05 — امکانات LMS آموزشی
- **پاسخ:** آزمون/تکلیف/نمره/گواهی/پیش‌نیاز سخت‌گیرانه مسیر/بانک سؤال **یافت نشد**. پیشرفت پخش درس برای DX VOD (`LessonPlaybackProgress`) وجود دارد. Enrollment فقط «حضور رکورد» است.
- **شواهد:** جستجوی schema؛ `LessonPlaybackProgress`
- **اطمینان:** زیاد برای غیاب؛ متوسط برای کامل‌بودن progress UX
- **کسب‌وکار:** آیا گواهی/آزمون در roadmap است؟ `NEEDS_BUSINESS_DECISION`

### Q06 — مسیرهای یادگیری
- **پاسخ:** `LearningPath` + `LearningPathStep` با markdown و لینک اختیاری به `courseId`. CRUD ادمین موجود. **مدل پیشرفت دانشجو روی path وجود ندارد.**
- **شواهد:** schema L374–414؛ `AdminService` path methods
- **اطمینان:** زیاد
- **پیشنهاد:** اگر هدف learning journey است، مدل progress جدا لازم است

### Q07 — سیاست دسترسی
- **پاسخ فعلی کد:** خرید پولی → Order PAID → Enrollment؛ رایگان → grant enrollment؛ پخش با entitlement. اشتراک/زمان‌دار/سازمانی در مدل نیست. اهدای دسترسی توسط ادمین از مسیرهای order status / free grant قابل استنباط است؛ «هدیه محصول» جدا نیست.
- **شواهد:** `commerce.service` markPaidIdempotent؛ `spotplayer.grantFreeAccess`؛ playback-authz
- **اطمینان:** زیاد برای دائمی بودن ضمنی Enrollment؛ کم برای سیاست محصول رسمی
- **کسب‌وکار:** دسترسی دائمی vs زمان‌دار؟ `NEEDS_BUSINESS_DECISION`

### Q08 — اختیارات مدرس
- **پاسخ:** پورتال `/instructor` برای overview/courses/wallet. ایجاد draft lesson و آپلود ویدیو برای دورهٔ assign‌شده؛ ویرایش فقط در `DRAFT/REJECTED`. قیمت‌گذاری/انتشار عمومی دوره در اختیار OWNER (ادمین). مدیریت دانشجویان مدرس دیده نشد.
- **شواهد:** `instructor-content.service`, `instructor` pages, `INSTRUCTOR_EDITABLE`
- **اطمینان:** متوسط-زیاد
- **کسب‌وکار:** مدرس marketplace مستقل یا فقط تولید محتوا؟ `NEEDS_BUSINESS_DECISION`

### Q09 — گردش بازبینی جلسات
- **پاسخ:** Draft → Submit (`SUBMITTED`) → Owner claim (`UNDER_REVIEW`) → publish (`PUBLISHED`) یا `REJECTED`. موازی: VideoAsset processing statuses. `APPROVED` در enum هست ولی در app code استفاده نشده (approve مستقیم PUBLISHED).
- **شواهد:** `instructor-content.service` ownerReview؛ schema LessonReviewStatus
- **اطمینان:** زیاد برای مسیر کد؛ اجرا زنده تأیید نشد → وضعیت کلی `IMPLEMENTED_NOT_TESTED`

### Q10 — کمیسیون و کیف پول مدرس
- **پاسخ:** بله — Wallet، Ledger، Withdrawal، BankAccount encrypted، PlatformFinanceSetting، UI ادمین و مدرس. تسویه درگاه بانکی واقعی خارج از اسکوپ کد (mark-paid دستی ادمین).
- **شواهد:** `instructor-finance.service`, admin instructors page, instructor wallet
- **اطمینان:** زیاد برای وجود؛ متوسط برای صحت حسابداری بدون audit مالی مستقل

### Q11 — مدل‌های فروش
- **پاسخ:** فروش تکی دوره + کوپن. پکیج/اشتراک/سازمانی/هدیه/اقساط به‌صورت مدل دامنه **نیست**. PRE_SALE/COMING_SOON حالت کاتالوگ است نه subscription.
- **شواهد:** Order روی یک course؛ نبود مدل subscription
- **کسب‌وکار:** کدام مدل درآمد هدف است؟ `NEEDS_BUSINESS_DECISION`

### Q12 — درگاه‌ها و مالی
- **پاسخ:** ZarinPal و AqayePardakht متصل در کد؛ تنظیمات پرچم در DB؛ credentials در env. تراکنش `PaymentTransaction` با وضعیت‌های verify. فاکتور رسمی/مالیات/مغایرت‌گیری خودکار/استرداد درگاهی **یافت نشد**. واحد: تومان. تسویه مدرس دستی.
- **شواهد:** gateways adapters؛ PaymentGatewaySetting؛ admin refund comment
- **اطمینان:** زیاد

### Q13 — معماری VOD
- **پاسخ:** آپلود خصوصی → VideoAsset → worker ffmpeg ladder → HLS encrypted → PlaybackSession + BFF delivery. Storage پیش‌فرض local؛ `minio` در factory fail-closed. Watermark/security settings در DB. زیرنویس به‌عنوان قابلیت محصول در ممیزی تأیید نشد.
- **شواهد:** `vod/*`, object-storage.factory، VideoSecuritySetting، docs security VOD
- **اطمینان:** زیاد برای معماری؛ کم برای زیرنویس

### Q14 — تفاوت پخشگرها
- **پاسخ:** SpotPlayer برای دوره‌های mapped (اغلب پولی) — لایسنس خارجی؛ DX VOD پخش خودمیزبان امن؛ SITE_PROGRESSIVE فایل progressive. کنترل نشست همزمان و revoke در DX VOD. Paid+SpotPlayer mapping می‌تواند پخش on-site را block کند.
- **شواهد:** `playback-authz.service.ts`؛ VideoPlaybackProvider
- **اطمینان:** زیاد

### Q15 — اتوماسیون مقالات
- **پاسخ:** صف هفتگی، keyword bank، source fetch، AI/fallback writer، QA، publish optional، revalidate journal. تصویرسازی اختصاصی/لینک‌سازی پیشرفته به‌عنوان ماژول جدا تأیید نشد.
- **شواهد:** `content-automation.service.ts`
- **اطمینان:** متوسط

### Q16 — مرکز سئو
- **پاسخ:** overview/content-audit/ai-status؛ analyze heuristic؛ suggest با AI؛ metadata در موجودیت‌ها؛ sitemap revalidate در cache؛ Google OAuth connect. Redirect manager اختصاصی در ادمین یافت نشد.
- **شواهد:** `seo.service`, `site-cache.ts`, google-connect
- **اطمینان:** متوسط-زیاد

### Q17 — مدیریت بدون تغییر سورس
- **پاسخ:** Home CMS، Paths CMS، Footer، course purchase notes، FAQ (API)، مقالات، مسیرها، کاتالوگ، کوپن، درگاه flags، integrations، system settings (بخشی)، SpotPlayer config.
- **شواهد:** `/admin/cms`, settings, payments
- **اطمینان:** زیاد برای موارد بالا؛ Landing builder عمومی نیست

### Q18 — KPIهای واقعی
- **پاسخ محاسبه‌شونده در کد:** داشبورد analytics، course performance، revenue از Order، realtime/traffic از AnalyticsEvent، VOD ops metrics. نرخ تکمیل دوره آموزشی جامع، رهاشدگی سبد، کمپین مارکتینگ پیشرفته **به‌صورت KPI اختصاصی تأیید نشد**.
- **شواهد:** analytics + revenue-analytics؛ نبود cart abandonment model
- **اطمینان:** متوسط

### Q19 — ارتباطات
- **پاسخ:** تیکت کامل‌نما؛ SMS OTP واقعی (SMS.ir)؛ email console؛ Notification مدل غنی؛ پیام انبوه/نظرسنجی محصولی یافت نشد. ارتباط مدرس-دانشجو جدا از تیکت محدود است.
- **شواهد:** tickets، notifications enums، messaging provider
- **اطمینان:** زیاد

### Q20 — نقش‌ها و مجوزها
- **پاسخ:** فقط STUDENT/OWNER/INSTRUCTOR. نقش سفارشی و permission matrix نیست. کنترل عملیات حساس عمدتاً OwnerGuard. Audit برای بسیاری از mutations.
- **شواهد:** UserRole enum؛ OwnerGuard؛ ActivityLog
- **اطمینان:** زیاد
- **کسب‌وکار:** آیا چند ادمین با دسترسی محدود لازم است؟ `NEEDS_BUSINESS_DECISION`

### Q21 — استقرار و عملیات
- **پاسخ معتبر از پروژه:** Compose prod با postgres/redis/web/api/worker؛ health endpoints؛ assertProductionEnv؛ docs VOD backup/runbook. Staging اختصاصی، ظرفیت‌سنجی، monitoring SaaS (Sentry/Datadog) در وابستگی‌ها دیده نشد. Backup به‌عنوان رویه مستند VOD وجود دارد نه به‌عنوان سرویس خودکار کامل در compose.
- **شواهد:** `docker-compose.prod.yml`, `docs/security/*`, `packages/config`
- **اطمینان:** متوسط

### Q22 — تغییرات ضروری برای پنل جامع
- **UI:** یکدست‌سازی IA، pagination، اتصال FAQ/migration، تفکیک settings vs integrations vs payments
- **Backend:** permission layer اختیاری، refund policy، حذف/deprecate مسیرهای موازی
- **DB:** فقط در صورت تصمیم LMS کلاسیک/اشتراک
- **Tests:** E2E admin critical paths
- **Infra:** staging، backup خودکار DB، monitoring
- **پرریسک:** تغییر entitlement/refund، تغییر VOD crypto، مهاجرت storage به object store، تغییر مدل نقش‌ها
- **کسب‌وکار:** تعریف «جامع» برای این کسب‌وکار `NEEDS_BUSINESS_DECISION`

---

## REPORT 05 — Missing Features & Gap Analysis

| قابلیت | ضروری برای مدل فعلی؟ | مشابه موجود؟ | وابستگی | اولویت پیشنهادی | تصمیم کسب‌وکار؟ |
|--------|----------------------|--------------|---------|------------------|-----------------|
| RBAC سفارشی | اگر چند ادمین | فقط 3 نقش | Auth redesign | P1 اگر چند اپراتور | بله |
| MFA ادمین | توصیه‌شده امنیتی | OTP دانشجو هست | Identity | P1 امنیتی | بله |
| آزمون/تکلیف/گواهی | فقط اگر LMS آموزشی کامل | خیر | مدل جدید بزرگ | P4 مگر هدف محصول | بله |
| پیشرفت مسیر یادگیری | اگر paths فروش/آموزش جدی | paths محتوایی هست | مدل progress | P2 | بله |
| اشتراک/اقساط | اگر مدل درآمدی | خیر | billing | P3–P4 | بله |
| استرداد درگاهی | برای عملیات مالی واقعی | REFUNDED دستی + ledger | payment adapters | P0–P1 | بله |
| لغو دسترسی پس از refund | بله برای صحت | ناقص در مسیر ردیابی‌شده | enrollment/playback | P0 | بله |
| سبد رهاشده | بازاریابی | خیر | funnel analytics | P3 | بله |
| ایمیل SMTP | پشتیبانی/اعلان | console only | messaging | P1 عملیاتی | بله |
| FAQ در UI ادمین | کم‌هزینه | API هست | BFF+UI | P3 | خیر |
| VOD migration UI کامل | برای cutover | Nest هست | BFF | P1 | خیر |
| Feature flags سیستمی | مفید | env + DB flags پراکنده | settings | P2 | خیر |
| خروجی Excel پیشرفته | گزارش‌گیری | CSV محدود کلاینتی | reporting | P3 | خیر |
| مانیتورینگ متمرکز | Prod | health محلی | infra | P1 | بله |
| پیام انبوه | بازاریابی | notifications مدل | channel providers | P3 | بله |

---

## REPORT 06 — Critical Workflows

### سناریوی ۱ — خرید پولی
**مسیر کد:** `startCheckout` → gateway redirect → `handleCallback` → `verifyPayment` → `markPaidIdempotent` (Order PAID + Enrollment + CouponRedemption) → `creditFromPaidOrder` → `queueAfterPaidOrder` → worker license → playback entitlement.  
**شکاف‌ها:** اجرای E2E زنده در این ممیزی نشد؛ mock hooks فقط تست.  
**خطا/idempotency:** callback idempotency تست دارد (`callback-idempotency.spec.ts`).  
**وضعیت اثبات:** منطق `IMPLEMENTED_NOT_TESTED` در ممیزی؛ اجزای واحد `VERIFIED` نسبی از وجود تست.

### سناریوی ۲ — رایگان
`grantFreeAccess` → enrollment → playback (progressive/DX_VOD؛ SpotPlayer اختیاری).  
**وضعیت:** کد موجود؛ اجرای زنده تأیید نشد.

### سناریوی ۳ — انتشار جلسه مدرس
Upload → VideoAsset → (process queue) → submit lesson → owner claim/review → PUBLISHED؛ cutover DX_VOD جدا در migration service.  
**شکاف:** UI کامل migration/cutover؛ استفاده نشدن `APPROVED`.

### سناریوی ۴ — مقاله
Admin upsertArticle یا automation run → published flag → site + revalidate/sitemap scopes.  
**شکاف:** وابستگی AI؛ QA خودکار محدود.

### سناریوی ۵ — کوپن
`validateCoupon` + checkout snapshot → redemption on PAID. Zero-pay path در کامنت به‌عنوان deferred.  
**تست:** `coupon-math.spec.ts`.

### سناریوی ۶ — تیکت
Create OPEN → messages → status transitions (`ticket-status.ts`) → admin reply/status؛ attachment + ClamAV optional.  
**شکاف UX ادمین:** لیست خطا را خالی نشان می‌دهد؛ جزئیات خارج از `/admin`.

### سناریوی ۷ — گزارش مالی
Revenue analytics از Order؛ ledger مدرس جدا؛ مالیات/صورتحساب رسمی نیست. Refund ledger compensating بدون gateway reverse.

### سناریوی ۸ — دسترسی
Login/session → role → OwnerGuard/InstructorGuard/AuthGuard → ActivityLog روی عملیات حساس ادمین.  
**شکاف:** MFA ادمین؛ permission fine-grained.

---

## REPORT 07 — Security & Technical Debt

| مورد | شدت | شواهد | نوع |
|------|------|--------|------|
| obfuscation 404 برای OWNER | مثبت | OwnerGuard, requireOwner | الگو |
| BFF SpotPlayer/tickets با 401 | متوسط | route handlers | ناهماهنگی امنیتی/افشا |
| مسیر تکراری gateway admin | متوسط | admin.controller vs commerce.controller | debt |
| Refund بدون revoke enrollment | بالا (اگر سیاست دائمی نباشد) | admin.service reverseForRefund comments | صحت دسترسی |
| Secrets: SystemConfig encryption + legacy SESSION_SECRET crypto | متوسط | credential-crypto vs system-config-crypto | پیچیدگی کلید |
| Email plaintext logging در dev | پایین-متوسط | sms-ir sendEmail log | privacy در لاگ |
| Pagination UI ناقص | متوسط | list pages | عملکرد/مقیاس |
| `admin.service.ts` بسیار بزرگ | متوسط | اندازه/مسئولیت | نگهداری |
| Typecheck web: import خراب vod-migration inventory | متوسط | گزارش typecheck قبلی محیط | BROKEN بالقوه build |
| API lint pending | پایین | package script echo | کیفیت |
| نبود monitoring متمرکز | متوسط | وابستگی‌ها | عملیات |
| Single OWNER model | بالا سازمانی | UserRole | مقیاس تیم |

---

## REPORT 08 — Recommended Admin Architecture

### حفظ
- هسته کاتالوگ، سفارش، کوپن، پرداخت flags، تیکت، مدرس/مالی، analytics، SpotPlayer، VOD ops، SEO، Activity، Settings

### اصلاح
- Pagination و error states یکدست
- Tickets admin UX (خطا + جزئیات زیر `/admin`)
- یکدست‌سازی 404 obfuscation در همه BFFها
- اتصال FAQ به CMS UI
- تکمیل BFF/UI برای VOD migration

### ادغام
- Integrations + بخش‌هایی از Settings + Payments flags در IA واحد «پیکربندی» با deep-link (حذف پراکندگی ذهنی، نه لزوماً حذف صفحات)

### بازطراحی
- مدل مجوزها اگر چند اپراتور لازم شود
- سیاست Refund/Access
- Learning paths اگر پیشرفت آموزشی هدف است

### ایجاد از نو (فقط با تصمیم کسب‌وکار)
- آزمون/گواهی/تکلیف
- اشتراک و صورتحساب دوره‌ای
- CRM کمپین/سگمنت پیشرفته
- ایمیل transactional واقعی
- Object storage production adapter

**پیشنهاد IA آینده (منطقی)**  
1. عملیات روزانه (داشبورد، سفارش، تیکت، بازبینی)  
2. کاتالوگ و محتوا  
3. رشد (سئو، اتوماسیون، کوپن)  
4. مالی (درآمد، مدرسین، درگاه)  
5. پخش و رسانه (SpotPlayer، VOD)  
6. پیکربندی و امنیت (settings، integrations، security، activity)

---

## REPORT 09 — Implementation Priorities

### P0 — امنیت و صحت داده
- تعریف و پیاده‌سازی سیاست Refund → Enrollment/Playback/License  
- **معیار:** تست‌های واحد/یکپارچه که پس از REFUNDED دسترسی دانشجو طبق سیاست قطع/حفظ شود  
- وابستگی: تصمیم کسب‌وکار

### P1 — زیرساخت ضروری پنل
- Pagination سرور+UI برای orders/customers/courses/activity  
- تکمیل VOD migration BFF/UI  
- Email provider یا اعلام رسمی out-of-scope  
- یکدست BFF auth responses  
- **معیار:** چک‌لیست API-UI parity؛ typecheck web سبز

### P2 — تکمیل فرآیندهای اصلی
- FAQ در CMS  
- بهبود tickets admin  
- تثبیت settings center runtime برای همه hybrid keys  
- Learning path progress (اگر تأیید شد)  
- **معیار:** سناریوهای ۱–۶ با تست غیرمخرب قابل تکرار در Dev

### P3 — UX و گزارش
- CSV/Excel غنی‌تر سمت سرور  
- قیف خرید/رهاشدگی اگر داده event کافی است  
- همگون‌سازی بصری صفحات ادمین

### P4 — پیشرفته
- RBAC سفارشی، MFA ادمین، اشتراک، LMS کلاسیک، مانیتورینگ SaaS

---

## REPORT 10 — Required Screenshots & Recordings

| # | صفحه/فرآیند | مدرک | نوع | چه چیزی دیده شود | چرا | اولویت |
|---|-------------|------|-----|------------------|-----|--------|
| 1 | منوی `/admin` کامل | اسکرین | SS | همه گروه‌ها و badgeها | صحت IA | بالا |
| 2 | داشبورد | اسکرین | SS | KPI و نمودار با داده واقعی Dev | MOCK vs real | بالا |
| 3 | ایجاد/ویرایش دوره + curriculum | ویدیو کوتاه | Rec 1–2د | ذخیره، ماژول/درس | CRUD واقعی | بالا |
| 4 | سفارش از PENDING تا PAID (sandbox) | ویدیو | Rec | callback/verify بدون افشای secret | صحت پرداخت | بالا |
| 5 | ثبت‌نام رایگان + پخش | ویدیو | Rec | player نوع progressive/DX | entitlement | بالا |
| 6 | بازی پولی SpotPlayer | ویدیو | Rec | block on-site یا لایسنس | تفاوت پخشگر | بالا |
| 7 | صف بازبینی مدرس | ویدیو | Rec | claim/approve/reject | گردش Q09 | بالا |
| 8 | کیف پول مدرس + withdrawal ادمین | اسکرین | SS | ledger و وضعیت | مالی مدرس | متوسط |
| 9 | تیکت ادمین تا بستن | ویدیو | Rec | reply/status | پشتیبانی | متوسط |
| 10 | CMS home/footer | اسکرین قبل/بعد | SS | تغییر در سایت عمومی | CMS | متوسط |
| 11 | اتوماسیون مقاله | اسکرین+لاگ غیرحساس | SS | status/run result | AI path | متوسط |
| 12 | SEO + Google status | اسکرین | SS | connected/not | integrations | متوسط |
| 13 | VOD ops + (اگر هست) migration | اسکرین | SS | health/alerts | عملیات | متوسط |
| 14 | Settings مرکز تنظیمات | اسکرین | SS | masked secrets، env_managed | امنیت پیکربندی | بالا |
| 15 | Security + Activity | اسکرین | SS | events و audit | ممیزی | متوسط |
| 16 | تحلیل درآمد/عملکرد دوره | اسکرین | SS | اعداد منطقی با سفارش‌ها | KPI | متوسط |
| 17 | خطای غیرOWNER به `/admin` | اسکرین | SS | 404 نه 403 | امنیت | بالا |
| 18 | Refund سفارش (اگر مجاز در Dev) | ویدیو | Rec | وضعیت دسترسی بعد از refund | P0 | بالا |

**درخواست نشود:** رمز عبور، توکن، کلید API، داده شخصی کاربران واقعی Production.

---

## REPORT 11 — Unanswered Questions

1. تعریف رسمی محصول: فروش ویدیو vs LMS کامل؟  
2. سیاست قطعی دسترسی پس از استرداد؟  
3. آیا چند اپراتور ادمین با نقش محدود لازم است؟  
4. آیا محیط Staging جدا وجود دارد و کیست مالک آن؟  
5. برنامه قطعی برای Email و Object Storage در Production؟  
6. آیا SpotPlayer برای همه دوره‌های پولی اجباری است یا DX VOD جایگزین استراتژیک است؟  
7. مالکیت مالی: مالیات/فاکتور رسمی خارج از سیستم؟  
8. آیا داده‌های AnalyticsSession در Production فعال و قابل اتکا هستند؟  
9. ظرفیت واقعی ویدیو/ذخیره و SLA پخش؟  
10. آیا typecheck شکست `vod-migration/inventory` روی شاخه فعلی هنوز برقرار است؟ (در ممیزی قبلی دیده شد؛ در این مرحله مجدداً اجرا برای تغییر ممنوع بود مگر خواندن)

---

## REPORT 12 — Final Assessment

### سؤال
> پروژه فعلی چقدر برای تبدیل شدن به یک پنل مدیریت جامع، واقعی، امن و قابل توسعه برای یک پلتفرم آموزشی حرفه‌ای آماده است؟

### پاسخ امتیازدهی (۰–۱۰۰)

| شاخص | وزن | امتیاز (۰–۱۰) | توضیح |
|------|-----|----------------|--------|
| صحت هسته فروش/دسترسی در کد | 20% | 7.5 | پرداخت verify + enrollment؛ refund ناقص |
| پوشش قابلیت‌های پنل فعلی | 15% | 8.0 | منوی گسترده و Prisma-backed |
| امنیت دسترسی ادمین | 15% | 7.0 | OWNER obfuscation خوب؛ RBAC ضعیف؛ MFA ادمین نیست |
| بلوغ VOD/پخش | 15% | 8.5 | معماری و تست زیاد؛ migration UI ناقص |
| LMS آموزشی کلاسیک | 10% | 2.0 | آزمون/گواهی/تکلیف غایب |
| عملیات/استقرار | 10% | 6.0 | compose+docs؛ staging/monitoring ضعیف در شواهد |
| کیفیت مهندسی/بدهی | 10% | 6.0 | تست دامنه خوب؛ API بزرگ؛ بعضی شکاف BFF |
| اثبات اجرایی زنده این ممیزی | 5% | 2.0 | UI/E2E زنده تأیید نشد |

**امتیاز کل تقریبی: ۶۶ / ۱۰۰**  
روش: Σ(وزن × امتیاز × ۱۰).

**تفسیر:**  
- برای **پلتفرم فروش دوره ویدیویی با مدرس و پشتیبانی** → آمادگی **قابل قبول تا خوب**، با کارهای P0/P1 مشخص.  
- برای **پنل جامع LMS حرفه‌ای دانشگاهی/آزمون‌محور** → آمادگی **ناکافی** بدون توسعه دامنه جدید.  
- این امتیاز بر اساس **شواهد سورس و تست‌های موجود در ریپو** است، نه تأیید Production live. پوشش شواهد این ممیزی: کد و ساختار ~بالا؛ runtime UI ~پایین.

### جمع‌بندی یک خطی
پنل مدیریت فعلی یک **سیستم واقعی و نسبتاً گسترده روی هستهٔ تجارت ویدیو** است، نه یک پوسته نمایشی؛ اما تا «پنل جامع امن و کامل LMS» فاصله معماری و محصولی مشخص دارد که باید با تصمیم کسب‌وکار و برنامه P0–P2 بسته شود.

---

## پیوست A — فایل‌های مرجع کلیدی

| موضوع | مسیر |
|--------|------|
| منوی ادمین | `apps/web/components/admin/admin-nav.ts` |
| Layout/guard UI | `apps/web/app/admin/layout.tsx`, `require-owner.tsx` |
| OwnerGuard | `apps/api/src/commerce/roles.guard.ts` |
| Admin API | `apps/api/src/admin/admin.controller.ts`, `admin.service.ts` |
| Schema | `packages/database/prisma/schema.prisma` |
| پرداخت | `apps/api/src/commerce/commerce.service.ts` |
| Playback | `apps/api/src/catalog/playback-authz.service.ts` |
| تنظیمات | `apps/api/src/system-config/*`, `docs/architecture/DX_SYSTEM_CONFIGURATION_INVENTORY.md` |
| استقرار | `docker-compose.prod.yml`, `docs/DEPLOYMENT.md` |

---

*پایان گزارش. هیچ فایل سورس دیگری در این مرحله تغییر داده نشد؛ تنها همین سند ممیزی ایجاد شد.*
