# IMPLEMENTATION_STATUS

Living ledger for the Zharfa / EDU personal education platform. Update in place; do not regenerate from scratch.

## Current Batch 04 — implementation in progress

Production-tree audit fell from seven findings to one. The lockfile retains Next 15.5.29 and Prisma 6.19.3. Nest platform-express 11.2.12 supplies Multer 2.5.0 upstream. Two narrow parent-specific resolutions replace PostCSS and Effect within their existing majors.

| Parent path | Before → after | Advisories and minimum patches | DXCode exposure |
|---|---|---|---|
| Web → Next → PostCSS | 8.4.31 → 8.5.23 | GHSA-qx2v-qp2m-jg93 (8.5.10), GHSA-6g55-p6wh-862q (8.5.12), GHSA-r28c-9q8g-f849 (8.5.18), GHSA-fxqj-rqcc-2cmp (8.5.23) | Build-time CSS processing. Next's latest 15.x release still pins the affected version. |
| API → Nest platform-express → Multer | 2.4.0 → 2.5.0 | GHSA-q7qp-rjg7-q26m (2.5.0) | Multipart upload request processing, including ticket and media uploads. |
| Database → Prisma client → Prisma CLI → Prisma config → Effect | 3.21.0 → 3.22.1 | GHSA-7589-6fvf-x4pw (3.22.1) | Config tooling during generation and migrations. No user-authored schema template input identified. |
| Same Prisma CLI/config path → deepmerge-ts | 7.1.5 remains | GHSA-ggr8-5vv4-36mx (8.0.0) | **High, unresolved.** Recursive object merging can exhaust the stack. Configuration originates from the repository and deployment tooling. No public request path to Prisma configuration merging was identified. Restrict build and migration inputs to reviewed configuration. Reassess a supported Prisma upgrade and migration compatibility before release. |

The API and Worker runtime Dockerfiles copy the builder pnpm store, which contains Prisma configuration tooling and deepmerge-ts 7.1.5. The Compose migration profile explicitly runs that tooling from the API builder. The Web runner copies standalone output. Tracked mounts target data volumes rather than Prisma configuration. Docker was unavailable locally, so built and deployed image contents and live mount overrides require operator inspection. Keep GHSA-ggr8-5vv4-36mx under release risk review.

The tracked Compose publishes loopback ports 3000 and 4000 and tracked Nginx upstreams match. Operators must confirm effective host bindings, selected virtual hosts and CDN origin trust on the live host. Deployment and provider behavior remain unverified.

The instructor portal now connects the assigned-course list to private lesson draft creation and title editing. Redirect after OTP verification has one navigation owner, and authenticated middleware uses the validated return path. The OWNER order form requires an explicit transition and confirmation. Upstream order read failures offer a safe GET retry. The API uses its existing provisioning rules to decide license retry availability and rejects manual transitions for unresolved transactions under the checkout lock. Unauthorized non-OWNERs retain the platform's concealed admin response.

Next slice: connect private media upload and submit-for-review to the instructor draft editor. Verify the rejected → revised → resubmitted and claimed → approved paths with two assigned identities and an OWNER. Then continue student account/session and support attachment workflows. External provider revocation, real iOS, historical media cutovers, remote CI and live topology retain their previous evidence boundaries.

Earlier Batch 04 evidence: 548 regressions and 58 Chromium checks passed before this continuation. The initial WebKit playback check passed through the course return URL; an immediate second navigation after dashboard sign-in failed. Current results are in TESTING.md.

## Historical Batch 03 — 2026-11-27

Implemented on `codex/education-auth-maturity`, preserving earlier uncommitted work. No push, merge, deployment, production data change, or schema migration. Final executed gates and the 50-row acceptance matrix are in [TESTING.md](./TESTING.md). Older limitations below describe their dated batches, not current behavior.

Final evidence: **548 regression tests + 52/52 browser tests passed**, followed through on the final code; workspace typecheck, genuine lint and production builds passed. Acceptance: **AUTH 25 PASS; EDU 23 PASS / 1 NOT VERIFIED / 1 BLOCKED**, scoped to the controlled evidence and limitations in the matrix. Temporary test servers and Redis were stopped after verification.

- Coupon capacity is reserved by unresolved orders under a PostgreSQL coupon row lock. Confirmation consumes one redemption; definitive failed/canceled orders release capacity. Unknown outcomes never expire into permission to repay. Refunded redemptions remain consumed under existing policy. There is no existing per-user coupon limit or course-specific coupon rule to fabricate.
- API and Worker share a durable conditional provisioning claim. Duplicate execution, crash after claim, unknown external outcome and timeout cannot blindly issue again. Only known pre-dispatch configuration failures can be retried. Late provider identifiers are retained without restoring refunded access. This is local serialization, **not external provider idempotency**. Unknown claims require provider reconciliation; no unsafe lease timeout is used.
- Authentication copy is centralized and reviewed: phone/code stages, labels, validation, request acknowledgment, actions, resend and validity countdowns, recovery, and disabled states. Digits use isolated direction. Network revalidation failure no longer also claims the code is invalid. Logout uses a fresh navigation after cookie clearing.
- Catalog supports existing category/topic/offer/level/search/sort parameters, normalizes invalid URLs, preserves filters across pagination, and exposes partial metadata failure. Order history is now a real account destination with all six financial states, Tehran/Persian dates, Toman amounts, empty/error/retry states and separate activation messaging. Refunded details are no longer described as unpaid. Pending access no longer promises a license within moments.
- New OWNER/instructor lessons default to DX VOD for free courses and SpotPlayer otherwise. Existing lessons remain unchanged. The existing bounded VOD migration inventory now identifies expected provider and mismatches. Local generated H.264/AES-HLS media exercises production session, manifest, key and segment delivery in the browser. Player/session retry remounts authorization; revoked enrollment is denied server-side.
- API 5xx and Worker failures use sanitized searchable activity records. Signed BFF correlation is validated by API middleware; payment/provisioning/transcode jobs retain IDs. Validation returns bounded field names/messages without values. Thirty-day operational retention deletes at most 500 records per hourly opportunity, excluding financial/security audit. Persistence and retention failures are visible per process. Web transport failures retain sanitized process logs when API/database persistence is unavailable. Coverage explicitly remains partial; empty diagnostics do not prove no errors occurred.
- OWNER activity diagnostics include bounded read-only payment recovery inventory, configuration presence and telemetry loss. Known authorities use existing verify/recheck; unknown initiation requires provider reconciliation. Official ZarinPal SDK inquiry requires an authority; its unverified list does not establish safe unknown-attempt matching. Aqaye inquiry requires account/transid/code credentials and does not document safe terminal classification of every unresolved outcome. No terminal failure or repayment permission is inferred from an undocumented negative result.
- Added isolated GitHub quality workflow (PostgreSQL, Redis, ffmpeg, browser artifacts). Remote execution is NOT VERIFIED. `pnpm prod:up` remains unchanged. Trusted edge/CDN rollout and rollback are in [deploy/nginx/README.md](../deploy/nginx/README.md).

### Remaining boundaries

- **BLOCKED — EDU-018:** external SpotPlayer revocation. Required evidence: provider-supported authenticated invalidation contract for the stored license identifier, observable post-invalidation denial, and explicit guarantees/limitations for cached keys and offline/downloaded content. Internal revocation and preserved identifiers are verified independently. No manual “mark revoked” action exists.
- Historical media migration is **NOT VERIFIED**: no production inventory or real historical masters were accessed. Per course, inventory existing access, obtain real source media, upload/process/approve DX assets for free content, verify entitlement and actual playback, then review an individual cutover. Retain previous provider identifiers and rollback mapping until verified. Paid content needs a verified SpotPlayer mapping; never bulk-switch it into website delivery.
- Live SMS/payment/SpotPlayer, actual Nginx/CDN forwarding and remote CI remain NOT VERIFIED. No CDN provider/range/header contract is tracked; do not treat an unverified proxy socket as the visitor. Provision matching secrets without committing them, restrict origin access, test the real chain and follow documented rollback.
- Dependency audit found 7 production-tree advisories (5 high, 2 moderate): PostCSS via Next, Multer via Nest, and Effect/DeepmergeTS via Prisma tooling. Direct Multer is already newer; the nested Nest copy still needs remediation. A forced DeepmergeTS major override was not introduced. Review compatible upstream upgrades before deployment. Pattern scanning found no private-key/AWS/GitHub token signatures in reviewed source directories; this is not a comprehensive secret audit.
- Real-device Safari, accessibility/assistive-technology review, full operational provider recovery and historical content remain separate acceptance work. Controlled integrations do not establish production readiness.

Provider references: [official ZarinPal inquiry implementation](https://github.com/ZarinPal/ZarinPal-node-SDK/blob/main/src/resources/Inquiries.ts), [official unverified implementation](https://github.com/ZarinPal/ZarinPal-node-SDK/blob/main/src/resources/Unverified.ts), [Aqaye transaction inquiry](https://aqayepardakht.ir/api/transinquiry/).

## Historical: educational maturity Batch 02 — 2026-11-27

The following is the preserved Batch 02 record. Its open-work statements are superseded by Batch 03 above.

Status: **IN_PROGRESS**. This is a reviewable implementation batch, not platform acceptance. No deploy, push, merge, production-data changes, or schema migration. Branch: `codex/education-auth-maturity`.

- Financial integrity: PostgreSQL serialization prevents concurrent checkout for the same student/course; unresolved and paid orders block another charge. Optional expected-price validation rejects a changed quote before reserving an order. Unknown gateway transport results remain pending. Callback verification claims and order locks prevent duplicate settlement and terminal-state downgrade. Confirmed payments survive provisioning failures. Refund and settlement serialize on the same student/course lock.
- Recovery: interrupted checkout disables blind repayment; failure pages defer to stored order status. Authenticated recheck verifies the stored gateway authority without starting a new payment. Unknown initiation without a stored authority still requires provider reconciliation; it is never automatically marked failed or released for repayment.
- Authentication: authenticated edge identity replaces arbitrary forwarded-IP trust. BFF forwards identity only with a matching secret. Cross-tab/visibility checks restore server timing; consumed OTP/session-creation failure asks for a new code. Fixed expired-cookie redirect loop, disabled-input autofocus, and blur-induced layout shifts that swallowed change-phone clicks.
- Provider policy: new free enrollment only creates DX VOD enrollment; enabling free-course SpotPlayer mappings is rejected. Pending legacy free jobs are held for review; existing successful keys are retained. OWNER diagnostics show a bounded, read-only refunded-license inventory and legacy-free mapping count. External revocation stays **UNCONFIRMED**.
- Errors: one global API exception filter supplies safe 5xx messages, stable codes, status, request ID, retry eligibility and authoritative timing. API 5xx diagnostics reuse OWNER activity logs, searchable by request ID. Auth/checkout transport errors have safe Web diagnostics. This is incremental: full Web/Worker correlation and structured field-level validation are not complete.
- UX/testing: catalog outage no longer appears as an empty search. Reusable isolated Playwright desktop/mobile fixtures use controlled SMS/payment adapters and block external API fetches. API and Worker lint are genuine ESLint checks; Worker cannot silently pass with no tests.
- Executed evidence and all 50 acceptance rows are maintained in [TESTING.md](./TESTING.md). Batch 01's 512 tests remain covered; Batch 02 has 528 passing regression tests and 42 passing controlled-provider browser checks. Workspace typecheck, genuine lint, production build and the final API rebuild passed. Acceptance: AUTH 24 PASS / 1 NOT VERIFIED; EDU 17 PASS / 7 NOT VERIFIED / 1 BLOCKED.

### Open P1 work and external boundaries

- **BLOCKED:** real SpotPlayer invalidation contract/provider evidence, including offline/downloaded content. No revocation endpoint or successful external status is fabricated. Preserve order/provider IDs, inspect provider panel, retain actual confirmation before any future reconciliation mutation. The current report is read-only and intentionally has no “mark revoked” button.
- **P1:** uncertain payment initiation without a persisted authority needs operator/provider reconciliation. Negative gateway verification also stays unresolved until terminal semantics are confirmed; this deliberately can hold canceled orders rather than risk a second charge. Do not cancel or permit repurchase merely because a timeout elapsed. Recheck can recover known authorities only.
- **P1:** concurrent external license issuance, complete coupon-cap reservation races, and legacy paid-course media routing need further verification. Existing historical access is preserved; do not bulk-disable mappings or delete licenses. Inventory affected courses, prepare DX VOD content, validate entitlements, and review individual migrations before changing legacy access.
- **P1:** all-surface error-contract migration, Worker/Web searchable persistence, bounded telemetry retention and loss reporting, field-level errors, and complete video/instructor/admin journey acceptance remain incomplete. API logging is best effort: database failure can leave only the sanitized process log; an empty activity search does not prove no incident occurred.
- Trusted edge configuration must be provisioned and tested on the actual Nginx deployment; the local header-contract tests do not verify deployed routing. Production commands, including `pnpm prod:up`, are unchanged.
- Live SMS, payment, SpotPlayer and deployed Nginx verification remain separate from controlled-provider tests. No production-readiness claim follows from these checks.

## Historical: Batch 01 — 2026-11-27

The following records describe the state at the end of Batch 01. Its “next batch” items are historical; current status and remaining work are above.

Overall roadmap: **IN_PROGRESS**, not production-ready. Older VERIFIED labels below describe historical checks, not acceptance of the full educational product.

| Priority / verified issue | Implemented correction | Evidence / limitation |
| --- | --- | --- |
| P0: OTP issuance read/write race; Redis 429 fell through to memory | PostgreSQL transaction advisory lock per destination; consumed challenges retain resend cooldown; atomic Redis increment/expiry; production OTP limits fail closed without Redis | Real PostgreSQL concurrency/replay/attempt-limit tests and rate-limit regressions |
| P0: registration requirements revealed before OTP proof | Verify/consume OTP before account-dependent validation | Real HTTP test for unknown challenge; registration conflicts require a fresh code |
| P0: refunds left enrollment and usable student licenses | Refund transaction removes enrollment and revokes playback sessions when no other PAID order exists; hides unpaid-order licenses; blocks provisioning/retry; serializes provider result storage with refund updates | Real DB refund regression, late-provider-result test; financial records and provider identifiers retained |
| P0: paid progressive playback accepted stale enrollment | Require a PAID order, matching DX VOD | Regression rejects refunded/canceled access even with stale enrollment |
| P1: OTP expiry ignored; no resend timer or refresh recovery | Server expiry/resend/time contract plus status endpoint; session-scoped challenge restore; monotonic elapsed timer; visibility revalidation; request guards; shared Persian/Arabic phone normalization | Real HTTP tests, timing tests, browser sign-in/refresh/incorrect-code/mobile/keyboard/logout checks with controlled SMS |
| P2: auth transport and unexpected errors lacked safe recovery | Bounded no-cache BFF, typed OTP errors, scoped sanitized identity error filter and request IDs; safe SMS transport failures | BFF/unit/HTTP tests; not a global error-contract rollout |
| P2: student API failures appeared as empty course/ticket lists | Separate unavailable states and retry links, bounded reads | Web regressions plus browser checks with unavailable course/support endpoints |
| P1: VOD inventory BFF import did not resolve | Correct relative import | Workspace typecheck and production build |

### Remaining blockers and next work

- **BLOCKED — external SpotPlayer revocation:** official [API documentation](https://spotplayer.ir/help/api) documents partial license edits, but does not establish a full invalidation contract. No endpoint or successful revocation was invented. Refunded license rows retain `REFUND_REVOCATION_REQUIRED` in existing admin diagnostics. Provider-panel review and confirmed invalidation remain necessary, including already-downloaded/offline content. Internal restrictions do not revoke a previously copied external key.
- **NOT VERIFIED:** real SMS delivery, payment gateways, SpotPlayer provisioning/revocation, production load, comprehensive accessibility, all roadmap acceptance scenarios. Controlled SMS/provider mocks are not proof of live integration.
- **Next batch:** complete refund external reconciliation and historical-record audit; review checkout/payment concurrency and pending-activation recovery, then free-course DX VOD routing and remaining catalog/student/instructor/admin workflows. The existing free-enrollment path still permits optional SpotPlayer mapping and needs alignment with the confirmed free-course rule.
- **Remaining auth review:** trusted proxy/client-IP forwarding, cross-tab/background edge cases, session-creation failure recovery, and complete AUTH acceptance coverage. This batch does not claim all 25 AUTH scenarios have passed.
- No schema migration added, no production data touched, no deployment or push. Existing deployment commands remain unchanged.

| Feature area | Status | Notes |
|--------------|--------|-------|
| Phase 0 Figma audit | VERIFIED | Project store + Figma `ecYEt09V8ZOGzG2sRd4cC1` |
| Phase 0 Repository audit | VERIFIED | See [phase-0-repo-audit.md](./phase-0-repo-audit.md) |
| Workspace / Docker foundation | VERIFIED | pnpm+turbo monorepo; compose Postgres/Redis/MinIO; health stubs. Compose itself **BLOCKED** in agent VM (no Docker CLI) — verified by file + scripts locally |
| Design tokens in code | VERIFIED | `@zharfa/ui` dark/light CSS vars, type scale, spacing/radius; typecheck clean |
| Design system components | VERIFIED | Button, Field, Badge, Notice, Dialog, CourseCard; typecheck + web build |
| Public web shell / home | VERIFIED | Layout, nav, theme toggle, hero; web production build |
| Identity / auth | VERIFIED | Phone OTP login/registration; SMS.ir Verify requires production credentials; live login smoke **BLOCKED** without Postgres/SMS.ir |
| Courses / catalog | VERIFIED | Unit tests (state/pricing); web/api build; seeded catalog runtime **BLOCKED** without migrate/seed |
| Orders / payments (ZarinPal, AqayePardakht) | VERIFIED | Unit tests (order status, coupon math, callback idempotency, mock adapter); real gateway → **BLOCKED** (`IMPLEMENTED_BUT_CREDENTIALS_REQUIRED` without merchant ids). No fake PAID |
| SpotPlayer access | VERIFIED | Unit tests (adapter, crypto, provisioning logic); real license API → **BLOCKED** (empty `SPOTPLAYER_API_KEY`). No invented keys |
| Support tickets | VERIFIED | Unit tests (status transitions, attachment rules/magic bytes); web client/server import split fixed for build |
| Notifications | VERIFIED | Unit tests (rate-limit); email/notification SMS remains console-only; OTP SMS uses SMS.ir Verify |
| Admin analytics | VERIFIED | Unit tests (date-range, aggregates); `/admin` in web build output |
| Public information architecture | IMPLEMENTED | Footer, mobile nav, FAQ, terms, 404, error, forbidden, `MAINTENANCE_MODE` |
| Journal | IMPLEMENTED | `Article` model, public `/journal`, owner editor, seed notes. Migration `20261107120000_articles` must be applied |
| Catalog discovery | IMPLEMENTED | Level filter, sort, clear filters; homepage categories and paths from the API |
| Course detail | IMPLEMENTED | Related courses, preview lessons, breadcrumbs, JSON-LD. No invented reviews or progress |
| Student security | IMPLEMENTED | Phone OTP sign-in, hashed sessions, profile management |
| Owner catalog editing | IMPLEMENTED | Course, category, chapter, and lesson create/delete UI on existing admin APIs. Lesson rename is API-only |
| Learning-path admin | NOT_STARTED | Public paths work. No owner editor yet |
| CMS / SEO | IMPLEMENTED | robots/sitemap include journal and info pages. Private routes stay noindex |
| Security docs + controls | VERIFIED | Docs present; headers module in build; HSTS opt-in |
| Performance (catalog/fonts/images) | VERIFIED | Docs + build; ISR/sitemap routes emitted |
| Seed data | BLOCKED | Seed script present; cannot run without Postgres/Docker in this environment |
| E2E / local delivery | VERIFIED | Phases 10–11: install/typecheck/lint/unit/build PASS; Docker/migrate/seed/runtime smoke + real integrations BLOCKED — see [TESTING.md](./TESTING.md) |

Statuses: `NOT_STARTED` · `IN_PROGRESS` · `IMPLEMENTED` · `TESTED` · `VERIFIED` · `BLOCKED`

**Honesty rule:** never use `VERIFIED_REAL_INTEGRATION` without live credentials. Missing payment/SpotPlayer/SMS credentials remain `IMPLEMENTED_BUT_CREDENTIALS_REQUIRED` / BLOCKED for live paths.

## Historical: product completion pass (2026-11-07)

Everything below is retained historical evidence, including residual limitations about placeholder lint, absent browser tests or authentication fallback. Those statements are superseded by the current Batch 03 section and current testing matrix; they are not present-day deployment claims.

| Check | Result |
| --- | --- |
| `pnpm db:generate` | PASS |
| `@zharfa/database` build | PASS |
| API / web / worker / database `tsc --noEmit` | PASS |
| `@zharfa/web` production build | PASS — 69 routes, including journal, FAQ, terms, account, admin editors |
| API Vitest | PASS — 17 files / 72 tests |
| `pnpm db:migrate` + seed + browser journeys | Not run — Postgres was not part of this session |
| Live payment / SpotPlayer | Still `IMPLEMENTED_BUT_CREDENTIALS_REQUIRED` |

## Phase 10–11 verification matrix (agent run)

| Check | Result |
|-------|--------|
| `pnpm install` | PASS |
| `pnpm db:generate` | PASS |
| `pnpm typecheck` | PASS |
| `pnpm lint` | PASS (api/worker ESLint still stub) |
| API Vitest | PASS — 17 files / 72 tests |
| Worker Vitest | PASS — no files (`passWithNoTests`) |
| `pnpm build` (web/api/worker/database) | PASS |
| Docker Compose / Postgres migrate+seed | BLOCKED — no Docker/`127.0.0.1:5432` |
| Live ZarinPal / AqayePardakht / SpotPlayer / SMS | BLOCKED — credentials empty |

## Residual limitations (honest)

- Notification outbound rate limit remains in-memory (not Redis).
- Auth rate limit falls back to per-process memory if Redis is down.
- CSP still allows `'unsafe-inline'` scripts for Next App Router (no nonce pipeline).
- HSTS off unless `ENABLE_HSTS=true` — correct for local; operators must enable deliberately behind HTTPS.
- Ticket attachments still on local private disk (not MinIO signed URLs).
- No CI dependency audit / secret scanning yet.
- Sitemap caps course list at pageSize 100 for the first page only.
- api/worker lint scripts are stubs (`lint: pending eslint setup`).
- No browser E2E suite yet.
