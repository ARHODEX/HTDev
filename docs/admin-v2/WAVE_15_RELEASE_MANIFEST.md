# Wave 15 Release Manifest — DXCode Control V2 RC

| Field | Value |
| --- | --- |
| Branch | `feat/admin-v2-wave-15-staging-integration` |
| Worktree | `/Users/dn/Desktop/htdev-admin-v2-wave-15-staging-integration` |
| Baseline SHA | `ed9d3daff2d22452051341d30de2099c5421365f` (Wave 14 tip) |
| RC tip SHA | `280bd1c840546d707156e83d0a73f4611bd3836a` |
| RC feature commit | `b4b6c5ae89b58ecf7a8f13274925f339e6ce14dd` |
| Node | v22.23.5 |
| pnpm | 10.33.4 (`packageManager: pnpm@10.33.4`) |
| Next.js | ^15.3.3 (resolved 15.5.29 in build) |
| NestJS | ^11.1.3 |
| Prisma | 6.19.3 |
| BullMQ | ^5.53.0 |
| Lockfile | `pnpm-lock.yaml` — `pnpm install --frozen-lockfile` PASS |

## Artifacts started in production mode

| Service | Command | Port |
| --- | --- | --- |
| API | `node apps/api/dist/main.js` | 4032 |
| Worker | `node apps/worker/dist/main.js` | 4033 health |
| Web | `node apps/web/.next/standalone/apps/web/server.js` | 3032 |

`next start` warns under `output: "standalone"` — **standalone server.js is the supported prod entry**.

## Migrations (41)

Full ordered list in `packages/database/prisma/migrations/` including:

- `20261118020000_wave_a_refund_entitlement`
- `20261118093000_admin_rbac_v1`
- `20261124170000_wave14_order_spend_index` → `Order_status_userId_idx`

Fresh DB `zharfa_wave15_test`: all 41 applied (~9.6s).  
Upgrade from Wave 13 dump → tip: applied only Wave 14 index (~3.4s). Idempotent second deploy: no pending.

## Required production configuration

See `packages/config/assert-production-env.cjs`. Critical keys:

- `SESSION_SECRET`, `OTP_PEPPER`, `INTERNAL_SECURITY_TOKEN` (≥24, distinct)
- `VOD_CONTENT_KEY_SECRET`, `VOD_SESSION_IP_HMAC_SECRET`, `VOD_BFF_CREDENTIAL_SECRET`
- `VIDEO_MASTER_ROOT`, `VIDEO_PACKAGE_ROOT`, `VIDEO_KEY_ROOT`
- `DATABASE_URL`, `REDIS_URL` (pathname `/N` now selects Redis DB)
- `WEB_ORIGIN`, `NEXT_PUBLIC_SITE_URL`, `API_PUBLIC_URL` (https unless `ALLOW_INSECURE_HTTP=true`)
- `PAYMENT_MOCK_HOOKS` / `SPOTPLAYER_MOCK_HOOKS` must be false in production

Local staging rehearsal used `ALLOW_INSECURE_HTTP=true` + isolated HTTP ports and Redis DB 15.

## Compatibility notes

- Catalog list responses are paginated objects (`items/total/...`) since Wave 14 — older Web expecting raw arrays is incompatible without pairing.
- Additive `Order_status_userId_idx` is safe for older app binaries.
- App rollback to pre-Wave-14 Web against migrated API: **not compatible** for categories/coupons/paths/customers spend UX.
