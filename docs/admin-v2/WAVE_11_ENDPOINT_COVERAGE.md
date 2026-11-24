# Wave 11 — Verified Administrative Endpoint Coverage

Generated from the actual Nest controller AST and enforced by `apps/api/src/admin/admin-endpoint-coverage.spec.ts`.

**152 administrative Nest endpoints.** Every listed route runs OwnerGuard and has explicit permission, active-member, or OWNER-only metadata.

When `ADMIN_RBAC_V1` is unset/false, every route remains OWNER-only. When enabled, OWNER retains access and STAFF must have an active membership and the required effective permissions. A vertical bar in the permission column means **any** listed grant. Missing classification fails closed for STAFF. The HTTP integration suite separately tests the guard and live database mutations; this table verifies source coverage, not runtime success of every provider operation.

| Method | Path | Required permission / principal | Source handler |
| --- | --- | --- | --- |
| GET | `/admin/activity` | `activity.read` | `admin/admin.controller.ts#activity` |
| GET | `/admin/analytics/courses` | `analytics.read` | `admin/admin.controller.ts#coursePerformance` |
| GET | `/admin/analytics/dashboard` | `dashboard.read` | `admin/admin.controller.ts#dashboard` |
| GET | `/admin/analytics/realtime` | `analytics.read` | `analytics/analytics.controller.ts#realtime` |
| GET | `/admin/analytics/revenue` | `analytics.revenue.read` | `admin/admin.controller.ts#revenue` |
| GET | `/admin/analytics/traffic` | `analytics.read` | `analytics/analytics.controller.ts#traffic` |
| GET | `/admin/articles` | `articles.read` | `admin/admin.controller.ts#articles` |
| POST | `/admin/articles` | `articles.write` | `admin/admin.controller.ts#createArticle` |
| DELETE | `/admin/articles/:id` | `articles.delete` | `admin/admin.controller.ts#removeArticle` |
| GET | `/admin/articles/:id` | `articles.read` | `admin/admin.controller.ts#article` |
| PATCH | `/admin/articles/:id` | `articles.write` | `admin/admin.controller.ts#updateArticle` |
| GET | `/admin/categories` | `categories.read` | `admin/admin.controller.ts#categories` |
| POST | `/admin/categories` | `categories.manage` | `admin/admin.controller.ts#createCategory` |
| DELETE | `/admin/categories/:id` | `categories.manage` | `admin/admin.controller.ts#removeCategory` |
| GET | `/admin/categories/:id` | `categories.read` | `admin/admin.controller.ts#category` |
| PATCH | `/admin/categories/:id` | `categories.manage` | `admin/admin.controller.ts#updateCategory` |
| GET | `/admin/cms/course-notes` | `cms.read` | `admin/admin.controller.ts#coursePurchaseNotes` |
| POST | `/admin/cms/course-notes` | `cms.manage` | `admin/admin.controller.ts#createCoursePurchaseNote` |
| DELETE | `/admin/cms/course-notes/:id` | `cms.manage` | `admin/admin.controller.ts#deleteCoursePurchaseNote` |
| PATCH | `/admin/cms/course-notes/:id` | `cms.manage` | `admin/admin.controller.ts#updateCoursePurchaseNote` |
| GET | `/admin/cms/faq` | `cms.read` | `admin/admin.controller.ts#faq` |
| POST | `/admin/cms/faq` | `cms.manage` | `admin/admin.controller.ts#createFaq` |
| DELETE | `/admin/cms/faq/:id` | `cms.manage` | `admin/admin.controller.ts#deleteFaq` |
| PATCH | `/admin/cms/faq/:id` | `cms.manage` | `admin/admin.controller.ts#updateFaq` |
| GET | `/admin/cms/footer` | `cms.read` | `admin/admin.controller.ts#footerCms` |
| PATCH | `/admin/cms/footer` | `cms.manage` | `admin/admin.controller.ts#updateFooter` |
| GET | `/admin/cms/home` | `cms.read` | `admin/admin.controller.ts#homeCms` |
| PATCH | `/admin/cms/home` | `cms.manage` | `admin/admin.controller.ts#updateHome` |
| GET | `/admin/cms/paths` | `cms.read` | `admin/admin.controller.ts#pathsCms` |
| PATCH | `/admin/cms/paths` | `cms.manage` | `admin/admin.controller.ts#updatePaths` |
| GET | `/admin/content-automation/keywords` | `automation.read` | `content-automation/content-automation.controller.ts#keywords` |
| POST | `/admin/content-automation/run` | `automation.run` | `content-automation/content-automation.controller.ts#run` |
| GET | `/admin/content-automation/status` | `automation.read` | `content-automation/content-automation.controller.ts#status` |
| GET | `/admin/coupons` | `coupons.read` | `admin/admin.controller.ts#coupons` |
| POST | `/admin/coupons` | `coupons.manage` | `admin/admin.controller.ts#createCoupon` |
| DELETE | `/admin/coupons/:id` | `coupons.manage` | `admin/admin.controller.ts#removeCoupon` |
| GET | `/admin/coupons/:id` | `coupons.read` | `admin/admin.controller.ts#coupon` |
| PATCH | `/admin/coupons/:id` | `coupons.manage` | `admin/admin.controller.ts#updateCoupon` |
| GET | `/admin/courses` | `courses.read` | `admin/admin.controller.ts#courses` |
| POST | `/admin/courses` | `courses.write` | `admin/admin.controller.ts#createCourse` |
| DELETE | `/admin/courses/:id` | `courses.delete` | `admin/admin.controller.ts#removeCourse` |
| GET | `/admin/courses/:id` | `courses.read` | `admin/admin.controller.ts#course` |
| PATCH | `/admin/courses/:id` | `courses.write` | `admin/admin.controller.ts#updateCourse` |
| POST | `/admin/courses/:id/lessons` | `courses.write` | `admin/admin.controller.ts#createLesson` |
| POST | `/admin/courses/:id/modules` | `courses.write` | `admin/admin.controller.ts#createModule` |
| GET | `/admin/customers` | `customers.read` | `admin/admin.controller.ts#customers` |
| GET | `/admin/customers/:id` | `customers.read` | `admin/admin.controller.ts#customer` |
| PATCH | `/admin/customers/:id` | `customers.manage` | `admin/admin.controller.ts#updateCustomer` |
| GET | `/admin/instructor-sessions` | `instructor_sessions.read` | `instructor/instructor-content.controller.ts#queue` |
| GET | `/admin/instructor-sessions/:id` | `instructor_sessions.read` | `instructor/instructor-content.controller.ts#reviewItem` |
| POST | `/admin/instructor-sessions/:id/claim` | `instructor_sessions.review` | `instructor/instructor-content.controller.ts#claim` |
| POST | `/admin/instructor-sessions/:id/review` | `instructor_sessions.review` | `instructor/instructor-content.controller.ts#review` |
| GET | `/admin/instructors` | `instructors.read` | `instructor/instructor-admin.controller.ts#list` |
| POST | `/admin/instructors` | `instructors.manage` | `instructor/instructor-admin.controller.ts#create` |
| GET | `/admin/instructors/:id` | `instructors.read` | `instructor/instructor-admin.controller.ts#get` |
| PATCH | `/admin/instructors/:id` | `instructors.manage` | `instructor/instructor-admin.controller.ts#update` |
| POST | `/admin/instructors/assignments` | `instructors.manage` | `instructor/instructor-admin.controller.ts#assign` |
| DELETE | `/admin/instructors/assignments/:courseId/:instructorProfileId` | `instructors.manage` | `instructor/instructor-admin.controller.ts#unassign` |
| GET | `/admin/instructors/options` | `instructors.read` | `instructor/instructor-admin.controller.ts#options` |
| GET | `/admin/instructors/withdrawals` | `instructor_finance.read` &#124; `instructor_withdrawals.manage` | `instructor/instructor-admin.controller.ts#listWithdrawals` |
| POST | `/admin/instructors/withdrawals/:id/approve` | `instructor_withdrawals.manage` | `instructor/instructor-admin.controller.ts#approveWithdrawal` |
| POST | `/admin/instructors/withdrawals/:id/mark-paid` | `instructor_withdrawals.manage` | `instructor/instructor-admin.controller.ts#markPaid` |
| POST | `/admin/instructors/withdrawals/:id/reject` | `instructor_withdrawals.manage` | `instructor/instructor-admin.controller.ts#rejectWithdrawal` |
| GET | `/admin/integrations` | `integrations.read` | `integrations/integrations.controller.ts#list` |
| POST | `/admin/integrations` | `integrations.manage` | `integrations/integrations.controller.ts#upsert` |
| POST | `/admin/integrations/test` | `integrations.manage` | `integrations/integrations.controller.ts#test` |
| DELETE | `/admin/lessons/:id` | `courses.write` | `admin/admin.controller.ts#deleteLesson` |
| PATCH | `/admin/lessons/:id` | `courses.write` | `admin/admin.controller.ts#updateLesson` |
| GET | `/admin/me/permissions` | Active admin membership | `admin-rbac/admin-me.controller.ts#permissions` |
| DELETE | `/admin/modules/:id` | `courses.write` | `admin/admin.controller.ts#deleteModule` |
| PATCH | `/admin/modules/:id` | `courses.write` | `admin/admin.controller.ts#updateModule` |
| GET | `/admin/nav-badges` | Active admin membership | `admin/admin.controller.ts#navBadges` |
| GET | `/admin/orders` | `orders.read` | `admin/admin.controller.ts#orders` |
| GET | `/admin/orders/:id` | `orders.read` | `admin/admin.controller.ts#order` |
| PATCH | `/admin/orders/:id` | `orders.update` &#124; `orders.refund` | `admin/admin.controller.ts#updateOrder` |
| POST | `/admin/orders/:id/retry-license` | `spotplayer.retry` | `admin/admin.controller.ts#retryOrderLicense` |
| GET | `/admin/paths` | `paths.read` | `admin/admin.controller.ts#learningPaths` |
| POST | `/admin/paths` | `paths.manage` | `admin/admin.controller.ts#createLearningPath` |
| DELETE | `/admin/paths/:pathId` | `paths.manage` | `admin/admin.controller.ts#removeLearningPath` |
| GET | `/admin/paths/:pathId` | `paths.read` | `admin/admin.controller.ts#learningPath` |
| PATCH | `/admin/paths/:pathId` | `paths.manage` | `admin/admin.controller.ts#updateLearningPath` |
| POST | `/admin/paths/:pathId/steps` | `paths.manage` | `admin/admin.controller.ts#createLearningPathStep` |
| DELETE | `/admin/paths/:pathId/steps/:stepId` | `paths.manage` | `admin/admin.controller.ts#removeLearningPathStep` |
| GET | `/admin/paths/:pathId/steps/:stepId` | `paths.read` | `admin/admin.controller.ts#learningPathStep` |
| PATCH | `/admin/paths/:pathId/steps/:stepId` | `paths.manage` | `admin/admin.controller.ts#updateLearningPathStep` |
| GET | `/admin/payments/gateways` | `payments.read` &#124; `payments.settings.manage` | `admin/admin.controller.ts#gateways` |
| PATCH | `/admin/payments/gateways` | `payments.settings.manage` | `admin/admin.controller.ts#updateGateway` |
| GET | `/admin/roles` | `roles.read` &#124; `roles.manage` | `admin-rbac/admin-roles.controller.ts#list` |
| POST | `/admin/roles` | **OWNER only**; `roles.manage` | `admin-rbac/admin-roles.controller.ts#create` |
| DELETE | `/admin/roles/:id` | **OWNER only**; `roles.manage` | `admin-rbac/admin-roles.controller.ts#archive` |
| PATCH | `/admin/roles/:id` | **OWNER only**; `roles.manage` | `admin-rbac/admin-roles.controller.ts#update` |
| GET | `/admin/roles/audit` | `roles.read` &#124; `roles.manage` | `admin-rbac/admin-roles.controller.ts#audit` |
| GET | `/admin/roles/catalog` | `roles.read` &#124; `roles.manage` | `admin-rbac/admin-roles.controller.ts#catalog` |
| POST | `/admin/roles/seed-templates` | **OWNER only**; `roles.manage` | `admin-rbac/admin-roles.controller.ts#seed` |
| GET | `/admin/security/events` | `security.read` | `security/security.controller.ts#events` |
| GET | `/admin/security/summary` | `security.read` | `security/security.controller.ts#summary` |
| GET | `/admin/seo/ai-status` | `seo.read` | `seo/seo.controller.ts#aiStatus` |
| POST | `/admin/seo/analyze` | `seo.manage` | `seo/seo.controller.ts#analyze` |
| GET | `/admin/seo/content-audit` | `seo.read` | `seo/seo.controller.ts#contentAudit` |
| POST | `/admin/seo/decision` | `seo.manage` | `seo/seo.controller.ts#decision` |
| GET | `/admin/seo/google/authorize-url` | `seo.manage` | `integrations/google-connect.controller.ts#authorizeUrl` |
| GET | `/admin/seo/google/status` | `seo.manage` | `integrations/google-connect.controller.ts#status` |
| GET | `/admin/seo/overview` | `seo.read` | `seo/seo.controller.ts#overview` |
| POST | `/admin/seo/suggest` | `seo.manage` | `seo/seo.controller.ts#suggest` |
| GET | `/admin/settings` | `settings.read` | `system-config/system-config.controller.ts#overview` |
| PATCH | `/admin/settings` | `settings.manage` | `system-config/system-config.controller.ts#update` |
| GET | `/admin/settings/audit` | `settings.read` | `system-config/system-config.controller.ts#audit` |
| GET | `/admin/settings/categories` | `settings.read` | `system-config/system-config.controller.ts#categories` |
| GET | `/admin/settings/encryption` | `settings.read` | `system-config/system-config.controller.ts#encryption` |
| GET | `/admin/settings/entries` | `settings.read` | `system-config/system-config.controller.ts#list` |
| POST | `/admin/settings/test` | `settings.manage` | `system-config/system-config.controller.ts#test` |
| POST | `/admin/spotplayer-licenses/:id/reconcile` | `spotplayer.reconcile` | `admin/admin.controller.ts#reconcileSpotPlayerLicense` |
| GET | `/admin/staff` | `staff.read` | `admin-rbac/admin-staff.controller.ts#list` |
| POST | `/admin/staff` | **OWNER only**; `staff.manage` | `admin-rbac/admin-staff.controller.ts#create` |
| PATCH | `/admin/staff/:id` | **OWNER only**; `staff.manage` | `admin-rbac/admin-staff.controller.ts#update` |
| GET | `/admin/staff/audit` | `staff.read` | `admin-rbac/admin-staff.controller.ts#audit` |
| DELETE | `/admin/topic-relations/:relationId` | `topics.manage` | `admin/admin.controller.ts#removeTopicRelation` |
| GET | `/admin/topics` | `topics.read` | `admin/admin.controller.ts#topics` |
| POST | `/admin/topics` | `topics.manage` | `admin/admin.controller.ts#createTopic` |
| DELETE | `/admin/topics/:id` | `topics.manage` | `admin/admin.controller.ts#removeTopic` |
| GET | `/admin/topics/:id` | `topics.read` | `admin/admin.controller.ts#topic` |
| PATCH | `/admin/topics/:id` | `topics.manage` | `admin/admin.controller.ts#updateTopic` |
| POST | `/admin/topics/:id/relations` | `topics.manage` | `admin/admin.controller.ts#addTopicRelation` |
| GET | `/admin/transactions` | `transactions.read` | `admin/admin.controller.ts#transactions` |
| POST | `/admin/video-assets/:assetId/process` | `vod.retry` &#124; `vod.manage` | `vod/processing/video-processing.controller.ts#enqueueAdmin` |
| GET | `/admin/video-jobs/:jobId` | `vod.read` | `vod/processing/video-processing.controller.ts#getAdmin` |
| POST | `/admin/video-jobs/:jobId/cancel` | `vod.manage` | `vod/processing/video-processing.controller.ts#cancelAdmin` |
| GET | `/admin/vod-migration/inventory` | `vod.migration.read` &#124; `vod.migration.review` | `vod/migration/vod-migration.controller.ts#inventory` |
| POST | `/admin/vod-migration/lessons/:lessonId/cutover` | `vod.migration.cutover` | `vod/migration/vod-migration.controller.ts#cutover` |
| GET | `/admin/vod-migration/lessons/:lessonId/readiness` | `vod.migration.read` &#124; `vod.migration.review` | `vod/migration/vod-migration.controller.ts#readiness` |
| POST | `/admin/vod-migration/lessons/:lessonId/rollback` | `vod.migration.rollback` | `vod/migration/vod-migration.controller.ts#rollback` |
| PATCH | `/admin/vod-migration/video-assets/:assetId/review` | `vod.migration.review` | `vod/migration/vod-migration.controller.ts#review` |
| GET | `/admin/vod-ops/alerts` | `vod.read` | `vod/ops/vod-ops.controller.ts#alerts` |
| GET | `/admin/vod-ops/assets` | `vod.read` | `vod/ops/vod-ops.controller.ts#assets` |
| GET | `/admin/vod-ops/courses/:idOrSlug` | `vod.read` | `vod/ops/vod-ops.controller.ts#course` |
| GET | `/admin/vod-ops/events` | `vod.read` | `vod/ops/vod-ops.controller.ts#events` |
| GET | `/admin/vod-ops/jobs` | `vod.read` | `vod/ops/vod-ops.controller.ts#jobs` |
| GET | `/admin/vod-ops/overview` | `vod.read` | `vod/ops/vod-ops.controller.ts#overview` |
| POST | `/admin/vod-ops/retention/purge` | **OWNER only**; `vod.retention.purge` | `vod/ops/vod-ops.controller.ts#purge` |
| GET | `/commerce/admin/gateways` | `payments.read` &#124; `payments.settings.manage` | `commerce/commerce.controller.ts#listGateways` |
| PATCH | `/commerce/admin/gateways` | `payments.settings.manage` | `commerce/commerce.controller.ts#updateGateway` |
| GET | `/spotplayer/admin/config` | `spotplayer.read` | `spotplayer/spotplayer.controller.ts#adminConfig` |
| PATCH | `/spotplayer/admin/config` | `spotplayer.manage` | `spotplayer/spotplayer.controller.ts#updateConfig` |
| GET | `/spotplayer/admin/diagnostics` | `spotplayer.read` | `spotplayer/spotplayer.controller.ts#diagnostics` |
| GET | `/spotplayer/admin/licenses` | `spotplayer.read` | `spotplayer/spotplayer.controller.ts#adminLicenses` |
| POST | `/spotplayer/admin/licenses/:id/retry` | `spotplayer.retry` | `spotplayer/spotplayer.controller.ts#retry` |
| GET | `/spotplayer/admin/mappings` | `spotplayer.read` | `spotplayer/spotplayer.controller.ts#listMappings` |
| POST | `/spotplayer/admin/mappings` | `spotplayer.manage` | `spotplayer/spotplayer.controller.ts#upsertMapping` |
| GET | `/tickets/admin` | `tickets.read` | `tickets/tickets.controller.ts#adminList` |
| GET | `/tickets/admin/:id` | `tickets.read` | `tickets/tickets.controller.ts#adminGet` |
| POST | `/tickets/admin/:id/reply` | `tickets.reply` | `tickets/tickets.controller.ts#adminReply` |
| PATCH | `/tickets/admin/:id/status` | `tickets.manage` | `tickets/tickets.controller.ts#adminTransition` |

## Additional branch and field checks

- `PATCH /admin/orders/:id`: REFUNDED requires `orders.refund`; other non-PAID transitions require `orders.update`; manual PAID is OWNER-only. An administrative refund does not prove payment-gateway money reversal.
- Course/article create and update additionally require `courses.publish` / `articles.publish` whenever publication fields are supplied. Omitted course publication status preserves the existing value or defaults a new course to DRAFT. Omitted article publication fields preserve existing values or create a draft.
- Automation run additionally requires `articles.publish` when resolved configuration enables auto-publication; the checked boolean is pinned into immediate/queued work.
- Instructor create/update supplied `commissionBps` additionally requires `settlements.manage`. General instructor read/manage responses redact commission, wallets, bank accounts, withdrawals and ledger entries without `instructor_finance.read` or `instructor_withdrawals.manage`. Sorting by commission also requires finance access.
- Customer administration cannot demote an OWNER. STAFF cannot change identity roles or edit OWNER/administrative-membership principals, including OTP identity contact fields.
- Dashboard and course analytics redact revenue fields without `analytics.revenue.read`; nav badges are filtered by domain permission and unknown badge paths are omitted.
- Private license bearer keys/URLs are not returned from administrative order or license responses. Integration configuration and audit metadata recursively redact credentials.
- Existing participant ticket routes remain authenticated participant operations. `PATCH /tickets/:id/status` allows cross-customer administration only after a live `tickets.manage` check; attachment downloads allow cross-customer access only after a live `tickets.read` check. OWNER and ticket-owner behavior is preserved.

## Next.js and non-administrative surfaces

| Surface | Enforcement |
| --- | --- |
| `/api/admin/**` BFF | Current session and live Nest admin membership; authoritative Nest route permission enforcement |
| `/api/admin/uploads/*` | Live `uploads.manage` permission before storage access |
| `/api/admin/cache/purge` | Live `cache.purge` permission |
| `/admin/**` server pages | Path-specific effective permission check through `requireAdmin` / `requireOwner` and middleware path context |
| Instructor upload/process routes | Existing InstructorGuard and assignment/ownership validation, not administrative membership |
| VOD playback/delivery/progress routes | Existing playback session and entitlement authorization; administrative membership does not confer student entitlement |
| Internal automation trigger | Existing configured internal token; not exposed through an admin STAFF permission |

Permission catalog: `apps/api/src/admin-rbac/permission-catalog.ts`. Source changes must keep this matrix and the coverage test consistent.
