# Testing

## P0 authentication incident — affected deployment awaiting evidence

The reported SMS-delivered login and registration failures remain open. Affected Web/API release IDs, verify status/code/request ID and cookie acceptance are unavailable. Local tests exercise the real BFF, Nest identity and PostgreSQL session persistence with controlled messaging. Verification consumes the challenge before resolving the account and creating the session; subsequent failures require a new challenge.

Four upstream response-contract cases failed before the BFF correction. Missing session token, null/empty success payload and an unusable authenticated-user/expiry response now return 502 plus a correlation ID and no cookie. Controlled account-store and session-store failures after consumption yield distinct 503 codes. Incorrect, expired and consumed codes retain their rejection behavior. The isolated database reported all 38 tracked migrations current.

The focused local Chromium auth suite passed 12 checks. The P0 HTTPS journey separately checks login and new registration, one account per number, a live database session, cookie flags, refreshed authenticated identity and server-side logout revocation. It can be repeated after building Web and API with E2E_PRODUCTION_WEB=1, the isolated service URLs and Playwright's Chromium project filtered to “P0 authentication journeys”. Real SMS delivery, deployed TLS/Nginx and production database and Redis configuration require separate evidence.

## Current Batch 04 verification

Final local gates passed: 559 regressions (354 API, 20 worker, 185 web), 62 desktop/mobile Chromium checks and two targeted WebKit checks (encrypted playback and immediate navigation). Workspace typecheck, lint and production builds passed. PostgreSQL and Redis used isolated local test settings.

SEC-004 compares the production pnpm advisory report before and after the targeted dependency updates. The new browser checks B04-ADM-001 and B04-INS-001 exercise filtered OWNER order pagination and instructor draft/public links against isolated PostgreSQL. B04-A11Y-001 checks the login layout at 320, 375, 390, 768, 1024 and 1440 CSS pixels and runs axe WCAG A/AA rules on the rendered desktop-width login page. Coverage is limited to those routes and states.

To exercise the protected playback test under WebKit, install Playwright WebKit and set E2E_WEBKIT=1 with the same isolated database and Redis settings used for Chromium. Run playwright test --project=webkit --grep 'real encrypted'. For real-device follow-up, enroll a test account in a free course with an approved video, open the lesson in iOS Safari, play, pause, rotate, enter and exit fullscreen, and close the dialog. With VoiceOver enabled, repeat by navigating named controls and verify focus returns to the lesson trigger. Device/assistive-technology acceptance remains NOT VERIFIED.

| Scenario | Result | Executed evidence and remaining limit |
|---|---|---|
| SEC-004 | PASS | Frozen install and production dependency audit verified six advisories removed. One high Prisma tooling advisory remains. |
| B04-ADM-001 | PASS | Chromium desktop and mobile emulation, isolated PostgreSQL and Redis. A search and FAILED status filter retained 31 fixture orders across forward and backward navigation. Order detail mutations are outside this check. |
| B04-INS-001 | PASS | Same environment. An assigned draft displayed its Persian status without a public link. After publication, reloading exposed its public link. The instructor then created and renamed a private draft and verified its persisted title after reload. |
| B04-A11Y-001 | PASS | Chromium desktop and mobile emulation captured login at six widths, checked horizontal overflow and ran axe on the final width. Screen-reader operation and other screens require separate checks. |
| B04-INS-002 | PASS | Two PostgreSQL instructor assignments. A different instructor cannot edit the draft. Its author cannot move it to a foreign chapter or submit without private media. An allowed chapter/title edit persists. |
| B04-AUTH-002 | PASS | Immediate navigation from sign-in to dashboard to course succeeded in WebKit and Chromium. WebKit additionally played real encrypted media via the sign-in return URL. Physical devices remain NOT VERIFIED. |
| B04-FIN-001 | PASS | PostgreSQL rejected concurrent manual PAID and CANCELED transitions on an order with an unresolved gateway attempt. The stored order remained AWAITING_GATEWAY. |
| B04-READ-001 | PASS | Web reader tests distinguish missing session, 401, 403, 404, 503, timeout, malformed JSON and incomplete payloads. The existing admin perimeter intentionally conceals routes from non-OWNERs. These transport tests do not establish that every failure reaches the reader through a live proxy. |
| B04-ADM-002 | PASS | Desktop/mobile Chromium. Student mutation was concealed and left the order unchanged. OWNER opened a filtered list result, recovered from an injected 503, confirmed cancellation, and verified the refreshed status, database row and actor audit record. |

## Historical Batch 03 — 2026-11-27

Final regression gate: **PASS — 548 tests** (352 API / 81 files, 20 Worker / 6 files, 176 Web / 26 files). Workspace typecheck **PASS** (8 tasks), genuine lint **PASS** (5 tasks), production builds **PASS** (5 tasks). Existing Web image/unused-disable and CSS compatibility warnings remain; API/Worker lint use zero-warning gates. Tests used isolated PostgreSQL `dxcode_auth_test_20261127` and temporary Redis port 6391. No production data touched.

Final browser gate: **PASS — 52/52 Playwright tests**, zero retries, 26 desktop Chromium and 26 Pixel 7 emulation checks, completed in 4.1 minutes **after the last dialog/query code changes**. Real media recovery/close, all financial history states, filter combinations/pagination, controlled BFF→API persistence, and the preserved baseline all passed. Final screenshots were inspected; HTML report and screenshot artifacts are in `playwright-report/` and `test-results/`. Remote CI and live providers remain NOT VERIFIED.

New reproducible evidence:

- `commerce/checkout-integrity.integration.spec.ts`: real PostgreSQL last-coupon-slot race, held unresolved reservation, repeated settlement, refund policy and definitive initiation-failure release.
- `apps/worker/src/access-provisioning.integration.spec.ts`: real PostgreSQL concurrent issuance, timeout/restart/crash window, preserved late result after refund, searchable Worker correlation.
- `admin/education-routing.integration.spec.ts`: actual OWNER/instructor creation defaults, preserved legacy lesson edits, bounded mismatched/missing-source inventory, and lost queue acknowledgment after a worker claim.
- `errors/application-exception.filter.spec.ts`: signed correlation/spoof rejection, async identity, sanitized field validation, telemetry persistence-loss counter/fallback and bounded retention excluding financial audit.
- `e2e/education.spec.ts`: existing baseline journeys plus all six order states/empty/outage/retry, combined catalog filters/sorting/history/partial metadata and real pagination, local encrypted video playback/recovery/revocation, controlled BFF→API failure persistence, and screenshot review of the actual learning/admin/instructor surfaces.

Visual review covers homepage, catalog, details, login, registration, OTP, checkout, payment/access-pending result, dashboard/access, order history, support, OWNER activity and active instructor overview. Desktop and Pixel 7 screenshots were opened and inspected. Corrections include stage-specific authentication instructions, separate validity/resend clocks, readable sort placement, order navigation, refund detail wording, no invented license delivery deadline, and retry controls. A clipped desktop video-dialog Close button was corrected by scrolling the body while retaining header/actions; the browser test checks its viewport visibility and closes the dialog. No arbitrary visual redesign. Native video controls/fullscreen affordance are present; real-device fullscreen/Safari behavior is not established by Chromium emulation.

Browser fixture requires local `ffmpeg`; it generates four seconds of actual H.264 media, encrypts HLS segments and stores test key material under a temporary directory removed by global teardown. Actual playback asserts advancing time and decoded width, not a mocked success component. External provider networking is disabled in the test API. Browser/API integration and regression suites run sequentially against the disposable database.

Intermediate failed runs were not counted as final evidence. They exposed a rejected-payment transition, nullable history consumer, test fixture field/unique-key mistakes, payment navigation timing, catalog metadata cache behavior, logout navigation, and a reused test Redis rate-limit window. The final sequence uses the dedicated disposable Redis instance with fresh state, without weakening security assertions. A prior 52/52 browser run preceded the last dialog/query corrections and is historical, not the final gate.

CI: `.github/workflows/quality.yml` adds isolated Postgres/Redis, all local gates, ffmpeg, Chromium and seven-day browser artifacts. No remote run was performed. `pnpm audit --prod --json` executed: **7 advisories (5 high, 2 moderate)** in nested PostCSS, Multer, Effect and DeepmergeTS. No forced major dependency override. Source-directory private-key/AWS/GitHub token-pattern scan found no matches; environment files were excluded and no secret values printed. This limited scan is not proof of absence of all secrets.

Telemetry retention is opportunistic and bounded (30 days, 500 records per hourly opportunity), not a background guarantee. Counts are process-local and reset on restart. API/Worker records are searchable; Web transport fallback cannot persist when its upstream/database is unavailable. Remaining partial coverage is explicit in OWNER diagnostics. No production database was touched; no live payment/message/license operation was tested.

### Historical Batch 02 gates — preserved baseline

Regression gate: **PASS — 528 tests** (344 API / 80 files; 17 Worker / 5 files; 167 Web / 24 files), isolated PostgreSQL `dxcode_auth_test_20261127` and Redis port 6391. No production database touched. New evidence includes checkout/callback concurrency, unknown/negative verification outcomes, changed price, order ownership/recheck, offer eligibility, concurrent multiple-order refunds, free routing with legacy mappings, global error sanitization, and real HTTP consumed-OTP/session failure with persisted request ID. Existing 512 tests remain included. Final API build and lint were rerun successfully after conservative verification hardening.

Static gates: workspace typecheck **PASS**; actual API/Worker ESLint **PASS** with zero warnings; workspace lint **PASS**, with pre-existing Web image/unused-disable warnings. API/Worker no longer use echo placeholders. Production workspace build **PASS** (5 tasks; Web/API/Worker included). Build emitted existing CSS/image warnings and connection-refused logs from prerender fetches while the isolated API was stopped; successful compilation does not verify live content availability.

Browser gate: **PASS — 42/42 Playwright tests**, desktop Chromium and Pixel 7 emulation, zero retries. Payment recheck/success, duplicate prevention, controlled gateway redirect, failed/pending/paid pages, catalog/search/empty/outage, free enrollment, revoked license, OWNER access, cross-tab consumption, loading controls, OTP/session/logout and keyboard/mobile cases executed. OTP layout screenshots were visually inspected. Subsequent conservative negative-verification hardening is separately covered by API integration/adapter regression tests; browser providers are controlled and always verify successfully.

### Reusable browser suite

`playwright.config.ts`, `e2e/server.cjs`, and `e2e/education.spec.ts` run real Web/API/session/database code with test-only SMS and gateway adapters. The fixture is outside production entrypoints; it refuses non-test execution. No real customer messages, payment calls, or SpotPlayer jobs are sent. Fixed OTP is confined to the fixture process. PostgreSQL must be local with `_test` in its database name; Redis must be local on a dedicated port or nonzero database. Never use production URLs for tests.

```bash
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
# Create an empty isolated database first; apply the repository's migrations:
DATABASE_URL="$TEST_DATABASE_URL" pnpm --filter @zharfa/database exec prisma migrate deploy
DATABASE_URL="$TEST_DATABASE_URL" REDIS_URL="$TEST_REDIS_URL" pnpm test
E2E_DATABASE_URL="$TEST_DATABASE_URL" E2E_REDIS_URL="$TEST_REDIS_URL" pnpm test:e2e
pnpm typecheck
pnpm lint
pnpm build
```

Run unit/integration and browser suites sequentially against a shared test database. Fixtures create and clean their own users/courses; use a disposable database because killed test processes can leave fixture rows. Playwright preserves failed traces/screenshots in `test-results`, HTML report in `playwright-report`, and explicit OTP layout screenshots. Desktop Chromium and Pixel 7 emulation are tested; this is not real-device Safari or a complete accessibility audit. Earlier browser runs exposed real focus, phone-change layout-shift and expired-cookie redirect defects; unsuccessful runs are not counted as passes.

### Trusted edge identity rollout (not deployed)

Web/API both inherit `INTERNAL_PROXY_SECRET` from the existing compose `env_file`. Provision a random value of at least 32 characters, then install a root-readable `/etc/nginx/snippets/dxcode-trusted-edge.conf` containing `set $dxcode_proxy_secret "THE_SAME_SECRET";`. Do not commit or log that secret. The tracked proxy snippet overwrites incoming identity headers, passes `$remote_addr`, and defaults to an empty secret. Without matching configuration, API uses the socket peer and ignores forwarded IPs; that is safe against spoofing but groups clients behind the proxy for rate limiting. Test direct spoofed headers and the full Nginx → Web BFF → API path before deployment. The code's unit tests do not substitute for `nginx -t` or deployed integration evidence. No Nginx binary is available in this local verification environment.

## Current acceptance matrix — Batch 03

All rows are applicable. “PASS” applies only to the named executed evidence. “NOT VERIFIED” means the complete scenario has not been demonstrated, even where implementation or narrower tests exist. `PW` means `e2e/education.spec.ts` desktop/mobile controlled-provider browser tests. API filenames below are under `apps/api/src`; Web filenames under `apps/web/lib`. Final PW gate is recorded separately. All 50 rows were reviewed in Batch 03; PASS is scoped to the named controlled evidence, not full production acceptance.

Coverage: AUTH — 25 PASS. EDU — 23 PASS, 1 NOT VERIFIED (historical migration), 1 BLOCKED (external revocation). These are evidence labels, not product-completion percentages.

| ID | Scenario / implementation | Executed test identifier | Result | Verification type / scope | Remaining limitation |
|---|---|---|---|---|---|
| AUTH-001 | Valid phone | PW Persian digits/countdown | PASS | Browser + actual API, controlled SMS | Controlled/local evidence only; live providers are separate. |
| AUTH-002 | Invalid phone | PW invalid phone/keyboard | PASS | Browser | Controlled/local evidence only; live providers are separate. |
| AUTH-003 | Persian/Arabic digits | PW digits + `identity/normalization.spec.ts` | PASS | Browser/unit | Controlled/local evidence only; live providers are separate. |
| AUTH-004 | Request loading | PW delayed request disables duplicate submission | PASS | Browser delayed transport; loading controls remain disabled | Controlled/local evidence only; live providers are separate. |
| AUTH-005 | Duplicate request prevention | OTP integration + PW delayed request | PASS | Real DB concurrent issuance and browser request count/disabled controls | Controlled/local evidence only; live providers are separate. |
| AUTH-006 | Server resend timing | PW countdown + `otp-timing.spec.ts` | PASS | Browser/unit | Controlled/local evidence only; live providers are separate. |
| AUTH-007 | Refresh countdown | PW refresh/duplicate prevention | PASS | Browser | Controlled/local evidence only; live providers are separate. |
| AUTH-008 | Background/cross-tab | PW background revalidation/cross-tab consumption | PASS | Visibility/refocus; OS suspension not tested | Controlled/local evidence only; live providers are separate. |
| AUTH-009 | Backend resend restriction | PW duplicate prevention + OTP integration | PASS | HTTP/real DB | Controlled/local evidence only; live providers are separate. |
| AUTH-010 | Incorrect code | PW incorrect code/session/replay | PASS | Browser | Controlled/local evidence only; live providers are separate. |
| AUTH-011 | Expired code | PW expired challenge | PASS | Browser/real DB controlled clock state | Controlled/local evidence only; live providers are separate. |
| AUTH-012 | Attempt cap | `identity/otp.integration.spec.ts` | PASS | Real DB | Controlled/local evidence only; live providers are separate. |
| AUTH-013 | SMS failure | `identity/messaging/sms-ir-messaging.provider.spec.ts` | PASS | Controlled provider responses; live delivery blocked | Controlled/local evidence only; live providers are separate. |
| AUTH-014 | SMS timeout | Same provider test file | PASS | Controlled transport rejection; live timeout not tested | Controlled/local evidence only; live providers are separate. |
| AUTH-015 | Network interruption | PW network failure + `otp-proxy.spec.ts` | PASS | Browser transport abort/unit | Controlled/local evidence only; live providers are separate. |
| AUTH-016 | Session creation | PW login; `identity/identity.integration.spec.ts` | PASS | Real session + session-failure/new-code recovery | Controlled/local evidence only; live providers are separate. |
| AUTH-017 | Replay | PW replay + OTP integration | PASS | Browser/real DB atomic consumption | Controlled/local evidence only; live providers are separate. |
| AUTH-018 | Phone change | PW changing phone | PASS | Corrected desktop/mobile run passed | Controlled/local evidence only; live providers are separate. |
| AUTH-019 | Safe errors | `errors/application-exception.filter.spec.ts`, identity HTTP | PASS | No exception/provider/body secrets in tested errors | Controlled/local evidence only; live providers are separate. |
| AUTH-020 | No OTP exposure | Identity HTTP + SMS provider tests | PASS | Production response/log paths controlled; local dev logging is intentional | Controlled/local evidence only; live providers are separate. |
| AUTH-021 | Session expiration | PW session expiry | PASS | Fixed expired-cookie redirect loop | Controlled/local evidence only; live providers are separate. |
| AUTH-022 | Safe navigation | PW safe redirect/incomplete code | PASS | External next URL rejected | Controlled/local evidence only; live providers are separate. |
| AUTH-023 | Persian wording | PW real page review/OTP layout; `auth-copy.spec.ts` | PASS | Browser screenshots + linguistic/source review | Chromium/Pixel emulation; native keyboards and full accessibility audit excluded. |
| AUTH-024 | Mobile/keyboard | PW keyboard/layout | PASS | Chromium/Pixel emulation; not full WCAG/device coverage | Controlled/local evidence only; live providers are separate. |
| AUTH-025 | Traceable auth failure | Identity HTTP session-failure test | PASS | Request ID persisted to existing activity log; DB-outage persistence not guaranteed | Controlled/local evidence only; live providers are separate. |
| EDU-001 | Real catalog data | PW catalog real fixtures | PASS | API-backed fixture data | Controlled/local evidence only; live providers are separate. |
| EDU-002 | Recoverable catalog failure | PW catalog outage/retry | PASS | Explicit failure distinct from empty | Controlled/local evidence only; live providers are separate. |
| EDU-003 | Search/filters | PW database catalog: 32 filter subsets, 5 sorts, URL history, pagination and metadata outage | PASS | Actual PostgreSQL/API + desktop/mobile browser | Existing supported filters only; no invented categories or filters. |
| EDU-004 | Empty results | PW empty search | PASS | Browser | Controlled/local evidence only; live providers are separate. |
| EDU-005 | Course metadata | PW free course details | PASS | Browser fixture title/offer | Controlled/local evidence only; live providers are separate. |
| EDU-006 | Free/paid distinction | PW free enrollment/paid checkout; free-routing tests | PASS | Controlled payment; legacy routing review remains | Controlled/local evidence only; live providers are separate. |
| EDU-007 | Coming-soon eligibility | Checkout integration eligibility test | PASS | Real DB; rejected before order/provider call | Controlled/local evidence only; live providers are separate. |
| EDU-008 | Prevent duplicate purchase | Checkout integration; PW existing enrollment | PASS | PAID/unresolved order block, enrollment UI | Controlled/local evidence only; live providers are separate. |
| EDU-009 | Server eligibility | Checkout integration eligibility/ownership tests | PASS | FREE/COMING_SOON/unpublished rejected; PAID exercised | Controlled/local evidence only; live providers are separate. |
| EDU-010 | Actual/changed price | `commerce/checkout-integrity.integration.spec.ts` | PASS | Real DB price mismatch before order/provider call | Controlled/local evidence only; live providers are separate. |
| EDU-011 | Discount authority | `commerce/checkout-integrity.integration.spec.ts`; `commerce/coupon-math.spec.ts` | PASS | Real PostgreSQL concurrency + unit pricing | No per-user/course restriction exists in schema. Unresolved reservations stay held; refunded uses remain consumed. |
| EDU-012 | Duplicate callbacks | Checkout integration concurrent verify | PASS | Real DB, one verification/settlement; controlled gateway | Controlled/local evidence only; live providers are separate. |
| EDU-013 | Unknown outcome | Checkout integration + PW interrupted/pending checkout | PASS | No unsafe retry; absent authority requires operator/provider reconciliation | Controlled/local evidence only; live providers are separate. |
| EDU-014 | Paid survives activation failure | Checkout integration + PW pending activation | PASS | Queue failure does not reverse PAID | Controlled/local evidence only; live providers are separate. |
| EDU-015 | Idempotent external license | Worker `access-provisioning.integration.spec.ts`; `admin/education-routing.integration.spec.ts` | PASS | Real PostgreSQL, controlled provider/queue failure | Local claim only; unknown external outcomes require reconciliation and are not automatically reissued. |
| EDU-016 | Valid entitlement | Playback authorization/session tests | PASS | Real DB + unit authorization, no live video device test | Controlled/local evidence only; live providers are separate. |
| EDU-017 | Refund revokes enrollment | `admin/refund.integration.spec.ts` | PASS | Real DB single/multiple orders; concurrent final refunds remove enrollment | Controlled/local evidence only; live providers are separate. |
| EDU-018 | External revocation | OWNER read-only reconciliation inventory | BLOCKED | Provider invalidation evidence unavailable; status UNCONFIRMED | Provider-supported invalidation and offline/downloaded-content guarantees remain unavailable. |
| EDU-019 | Revoked access | Refund/late-result tests + PW revoked license | PASS | Internal retrieval/playback; copied external keys/offline content excluded | Controlled/local evidence only; live providers are separate. |
| EDU-020 | Free DX VOD routing | PW encrypted playback; `admin/education-routing.integration.spec.ts`; free-routing tests | NOT VERIFIED | New behavior verified with actual DB/browser; historical inventory code tested | Historical media/cutover not performed; source content and per-course review required. |
| EDU-021 | Video recovery | PW real encrypted local video: aborted initialization, retry, decoded width/time, close, revoked access; VOD delivery suites | PASS | Actual local AES-HLS playback + server authorization | Chromium/Pixel emulation only; real-device Safari/fullscreen and live historical content excluded. |
| EDU-022 | Actual dashboard access | PW dashboard/free/revoked/pending activation | PASS | Controlled fixtures and outage recovery | Controlled/local evidence only; live providers are separate. |
| EDU-023 | Order history | PW order history: six states, empty, outage/retry, refund details; checkout ownership integration | PASS | Actual DB/API and browser | Controlled financial records; no real payment or refund performed. |
| EDU-024 | Admin authorization | PW diagnostics student/OWNER | PASS | Student gets intentional concealed 404; OWNER gets 200. Broader CRUD/instructor journeys not covered | Controlled/local evidence only; live providers are separate. |
| EDU-025 | Request-ID diagnostics | PW BFF failure correlation; error-filter, routing queue-claim and Worker provisioning tests | PASS | Web/API HTTP + Worker real DB + sanitized loss/retention tests | Operational coverage remains partial; Web transport fallback/process counters are not durable DB evidence during outage. |

## Historical Batch 01 verification — 2026-11-27

This section preserves the earlier execution record. Statements about missing Playwright and placeholder lint describe Batch 01, not the current implementation above.

Tests ran against a newly created, isolated local PostgreSQL database (`dxcode_auth_test_20261127`, all 38 existing migrations applied) and a temporary Redis instance on port 6391. No existing application database was migrated/reset/seeded. The initial plain `pnpm test` failed because DATABASE_URL was absent; subsequent isolated runs supplied both DATABASE_URL and REDIS_URL.

- PASS: final `pnpm test`: **328 API tests (75 files), 17 worker tests (5 files), 167 web tests (24 files)**; all 512 tests passed against isolated services.
- PASS: workspace typecheck; production build (web/API/worker/database); web lint with existing image/unused-disable warnings. API/worker lint scripts remain placeholders, not static-analysis evidence.
- PASS: real-database OTP concurrent issuance, consume-once, replay, cooldown, attempt cap, expiry, status binding; real HTTP registration/session/logout lifecycle with controlled messaging; refund enrollment removal, student license filtering, and late provider result handling.
- PASS: browser validation using the real auth code and an isolated test-only SMS fixture: Persian digits, invalid phone, refresh-restored countdown, incorrect code, successful session/navigation, logout, 390px layout, OTP autofill attribute and keyboard navigation. Dashboard/support unavailable-data messages and retry navigation also checked.
- Controlled/mocked only: SMS provider HTTP outcomes and browser SMS delivery. NOT VERIFIED: real external SMS/payment/SpotPlayer calls; full WCAG audit; full 50-scenario AUTH/EDU acceptance scope.
- Browser tests were interactive CUA checks; no reusable Playwright suite was added.

For reproducibility, supply **isolated** PostgreSQL and Redis URLs to `pnpm test`. Never point integration tests at production. Tests create and clean their own fixture rows. The browser fixture was temporary, outside the repository; no production OTP bypass was added.

## Commands (local)

```bash
pnpm install
pnpm db:generate
pnpm --filter @zharfa/database build   # required before API vitest (CJS dist)
pnpm typecheck
pnpm lint
pnpm test                              # builds database, then API + worker Vitest
pnpm build                             # web + api + worker
```

API tests live under `apps/api/src/**/*.spec.ts` (Vitest). Worker has 17 tests across 5 files and `passWithNoTests: false`. Web has 167 tests across 24 files.

The current in-repo Playwright suite is described above. End-to-end against real gateways/SpotPlayer/SMS remains **blocked** without credentials/provider confirmation (see README integration table).

## Historical: what Phase 10 verified in CI/agent environment

| Check | Result | Notes |
|-------|--------|-------|
| `pnpm install` | PASS | |
| `pnpm db:generate` | PASS | |
| `pnpm typecheck` | PASS | all workspace packages |
| `pnpm lint` | PASS | web: ESLint next/core-web-vitals; api/worker: stub echo only |
| `pnpm test` (API) | PASS | 17 files / 72 tests |
| `pnpm test` (worker) | PASS | no test files (passWithNoTests) |
| `pnpm build` (database, api, worker, web) | PASS | |
| `pnpm docker:up` | BLOCKED | Docker CLI not available in this agent VM |
| `pnpm db:migrate` / `db:seed` | BLOCKED | no Postgres at `127.0.0.1:5432` without Compose |
| Live ZarinPal / AqayePardakht verify | BLOCKED | empty merchant credentials |
| Live SpotPlayer license create | BLOCKED | empty `SPOTPLAYER_API_KEY` |
| Real SMS / email delivery | BLOCKED | console adapters only |

## Mock hooks (tests only)

- `PAYMENT_MOCK_HOOKS=true` — unit/integration mock adapters; still requires explicit verify (browser return alone never marks PAID).
- `SPOTPLAYER_MOCK_HOOKS=true` — mock license create; never invents success without that call.
- Never enable mocks in production.

## Manual smoke (when Docker is available)

1. `pnpm docker:up && pnpm db:migrate && pnpm db:seed`
2. Start web/api/worker; hit health URLs.
3. Request an OTP for `09120000000`; in development, read the code from API logs and sign in as the OWNER → `/admin`.
4. Request an OTP for `09121111111`; sign in as the student → `/dashboard`, browse courses, open tickets.
5. Confirm paid checkout stays disabled (or returns credentials-required) when gateway env vars are empty.
