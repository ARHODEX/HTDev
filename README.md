# DXCode (HTDev)

Persian-first technology education platform. Product brand: **DXCode**. Monorepo: Next.js web, NestJS API, BullMQ worker, Prisma + PostgreSQL, Redis, MinIO.

Brand system details: [`docs/BRANDING.md`](docs/BRANDING.md). Internal npm scopes remain `@zharfa/*` (package identifiers, not the public brand).

## Stack

| App / package | Role |
|---------------|------|
| `apps/web` | Next.js App Router, RTL public shell, auth BFF, catalog/paths, student dashboard; mounts `/admin` |
| `apps/admin` | TailAdmin + DXCodeGlassTheme (`basePath: /admin`); served same-origin via web on :3000 |
| `apps/api` | NestJS HTTP API (Identity, Catalog, Commerce, SpotPlayer, Tickets, Notifications, Admin) |
| `apps/worker` | BullMQ jobs (`access-provisioning`) |
| `packages/database` | Prisma schema + client + seed |
| `packages/ui` | Design system tokens/components (`@zharfa/ui`) — CSS vars still prefixed `--zharfa-*` |
| `packages/config` | Shared TS configs |

## Prerequisites

- Node.js ≥ 20
- [pnpm](https://pnpm.io) 10.x (`corepack enable && corepack prepare pnpm@10.33.4 --activate`)
- Docker + Docker Compose (Postgres 16, Redis 7, MinIO)

## Local setup (exact)

```bash
# 1. Install
pnpm install

# 2. Environment (root .env — Prisma scripts load it via dotenv-cli)
cp .env.example .env

# 3. Infrastructure
pnpm docker:up
# wait until healthy: docker compose ps
# expected: zharfa-postgres, zharfa-redis, zharfa-minio

# 4. Prisma client + migrate + seed
pnpm db:generate
pnpm db:migrate          # prisma migrate dev (uses root .env DATABASE_URL)
pnpm db:seed             # demo users, catalog, coupons, sample orders/tickets

# 5. Dev processes (separate terminals, or turbo)
pnpm --filter @zharfa/web dev      # http://localhost:3000
pnpm --filter @zharfa/api dev      # http://localhost:4000/health
pnpm --filter @zharfa/worker dev   # http://localhost:4001/health
```

All apps via Turbo:

```bash
pnpm dev
```

Production-ish local builds:

```bash
pnpm build
pnpm --filter @zharfa/web start
pnpm --filter @zharfa/api start
pnpm --filter @zharfa/worker start
```

## Local URLs

| Surface | URL |
|---------|-----|
| Web (public) | http://localhost:3000 |
| Student dashboard | http://localhost:3000/dashboard |
| Admin (OWNER) | http://localhost:3000/admin (`pnpm --filter @zharfa/web dev`) |
| API health | http://localhost:4000/health |
| Worker health | http://localhost:4001/health |
| Web health | http://localhost:3000/api/health |
| MinIO API / console | http://localhost:9000 · http://localhost:9001 |
| Postgres | `127.0.0.1:5432` (`zharfa` / `zharfa` / db `zharfa`) |
| Redis | `redis://127.0.0.1:6379` |

## Demo accounts (seed)

| Role | Username | Phone |
|------|----------|-------|
| OWNER (admin) | `admin` | `09120000000` |
| STUDENT | `sara` | `09121111111` |
| STUDENT | `reza` | `09122222222` |
| STUDENT | `niloofar` | `09123333333` |
| STUDENT | `amir` | `09128888888` |

Sign in or create an account using the phone number and a one-time SMS code.
Only in non-production development without SMS configuration, OTP is printed in API logs. Never enable or copy this logging behavior into production. Production requires
`SMS_IR_API_KEY`, `SMS_IR_OTP_TEMPLATE_ID`, and a matching
`SMS_IR_OTP_PARAMETER_NAME` configured in the SMS.ir Verify template.

- Admin panel: `pnpm --filter @zharfa/web dev` → sign in as `admin` at `/login` → http://localhost:3000/admin
- Revenue analytics: http://localhost:3000/admin/analytics/revenue (verified paid orders grouped by payment date; refund amounts are explicitly marked as order values, not gateway-confirmed refunds)
- Course performance report: http://localhost:3000/admin/analytics/courses (paid orders and enrollments from database records; visitor and lesson engagement are not currently measured)
- Student flows: sign in as `sara` (or peers) → http://localhost:3000/dashboard
Seed also creates categories, courses, curriculum, learning paths, coupons, gateway/SpotPlayer settings rows, sample PENDING/FAILED orders, historical PAID analytics fixtures (seed-only), tickets, notifications, CMS FAQ, and activity log samples. Adapters **never** invent runtime `PAID` or SUCCEEDED SpotPlayer licenses.

## Integration credential status (honest)

| Integration | Env vars | Local status | Notes |
|-------------|----------|--------------|-------|
| ZarinPal | `ZARINPAL_MERCHANT_ID`, `ZARINPAL_SANDBOX` | `IMPLEMENTED_BUT_CREDENTIALS_REQUIRED` when empty | No fake PAID; paid purchase UI disabled without merchant id |
| AqayePardakht | `AQAYE_PARDAKHT_PIN`, `AQAYE_PARDAKHT_SANDBOX` | Sandbox-ready with official pin `sandbox` when PIN empty + sandbox on; live needs real PIN | Same verify/idempotency rules; startpay `/startpay/sandbox/{transid}` in sandbox |
| SpotPlayer | `SPOTPLAYER_API_KEY`, `SPOTPLAYER_LICENSE_ENDPOINT` | `IMPLEMENTED_BUT_CREDENTIALS_REQUIRED` when empty | Payment PAID ≠ license SUCCEEDED; no invented keys |
| SMS.ir OTP | `SMS_IR_API_KEY`, `SMS_IR_OTP_TEMPLATE_ID`, `SMS_IR_OTP_PARAMETER_NAME` | Configured in production | Verification codes use the SMS.ir Verify API; development logs OTP codes |
| Payment/SpotPlayer mocks | `PAYMENT_MOCK_HOOKS`, `SPOTPLAYER_MOCK_*` | Unit/test only | **Never** enable in production; mocks still require explicit verify/create calls |

Do **not** claim `VERIFIED_REAL_INTEGRATION` without live merchant/SpotPlayer/SMS credentials.

## Auth / catalog / commerce surfaces

| Surface | Path |
|---------|------|
| Login / register | `/login` · `/register` (phone + one-time SMS code) |
| Student dashboard | `/dashboard` |
| Admin shell (OWNER) | `/admin` (+ courses, orders, tickets, payments, SpotPlayer, CMS, …) |
| Courses / paths / journal | `/courses`, `/courses/[slug]`, `/paths`, `/journal` |
| Purchase + payment pages | `/courses/[slug]/purchase`, `/payments/{pending,success,failure}` |
| Student account | `/dashboard` (نمای کلی) · `/dashboard/tracks` (تخصص‌ها) · `/dashboard/tickets` (پشتیبانی) |
| API identity | `POST /identity/otp/request\|otp/verify\|logout`, `GET /identity/me` |
| API catalog | `GET /catalog/*` |
| API commerce | checkout, coupons, orders, gateway callbacks |
| API SpotPlayer / tickets / notifications / admin | `/spotplayer/*`, `/tickets/*`, `/notifications/*`, `/admin/*` |

Web sets an **HttpOnly** `zharfa_session` cookie via Next.js BFF routes under `/api/auth/*`. Nest accepts cookie or `Authorization: Bearer`.

## Important product constraints

- Currency display: **Toman**
- Payments: ZarinPal + AqayePardakht only — **no fabricated payment success**
- Protected video: SpotPlayer — **no fake license success**
- Not a multi-instructor marketplace; no custom video hosting
- SMS verification uses the SMS.ir Verify API in production; development OTPs are logged

## Production (VPS + Docker)

Recommended path for a single VPS:

```bash
cp .env.production.example .env.production
# Fill HTTPS origins + strong secrets + SMS.ir credentials / POSTGRES_PASSWORD
pnpm prod:up
pnpm prod:migrate
# Point DNS + TLS reverse proxy (Caddy/Nginx) at 127.0.0.1:3000 (web) and :4000 (api)
```

Boot refuses production start if mock payment/SpotPlayer hooks are on, secrets are weak/default, or SMS.ir credentials are missing.
Full Persian walkthrough: [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).

## Docs

- [`docs/PRODUCT.md`](./docs/PRODUCT.md) — **سند محصول A تا Z** (سفر کاربر، نقش‌ها، کاتالوگ، پرداخت، VOD، ادمین)
- [`docs/IMPLEMENTATION_STATUS.md`](./docs/IMPLEMENTATION_STATUS.md) — living feature ledger (VERIFIED / BLOCKED)
- [`docs/TESTING.md`](./docs/TESTING.md) — how to run checks; what this environment verified
- [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) — local + production (Docker Compose) deploy guide
- [`CHANGELOG.md`](./CHANGELOG.md) — phase summary
- [`SECURITY.md`](./SECURITY.md) — security posture
- [`docs/security/`](./docs/security/) · [`docs/performance/`](./docs/performance/) · [`docs/admin-v2/`](./docs/admin-v2/)

## Scripts

| Script | Description |
|--------|-------------|
| `pnpm install` | Install workspace deps |
| `pnpm dev` | Turbo dev for all packages |
| `pnpm build` | Build database → api / worker / web |
| `pnpm typecheck` | Typecheck all packages |
| `pnpm lint` | Lint (web: ESLint via next lint; api/worker: stub pending full ESLint) |
| `pnpm test` | Build `@zharfa/database` then API + worker Vitest |
| `pnpm docker:up` / `docker:down` / `docker:ps` | Local Compose infra (Postgres/Redis/MinIO) |
| `pnpm prod:up` / `prod:down` / `prod:ps` / `prod:migrate` | Production Compose stack |
| `pnpm db:generate` | Prisma generate (root `.env`) |
| `pnpm db:migrate` | Prisma migrate dev |
| `pnpm db:migrate:deploy` | Prisma migrate deploy (production) |
| `pnpm db:seed` | Seed admin + students + catalog + fixtures |
| `pnpm db:studio` | Prisma Studio |
