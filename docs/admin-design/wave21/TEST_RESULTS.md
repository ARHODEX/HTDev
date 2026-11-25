# Wave 21 — Test Results

Tip base: `4632e4bdf38982420b787be6b1610153aeed6ed9` · Verified 2026-11-25 ~04:23 UTC

## Typecheck

```
cd apps/admin && pnpm exec tsc --noEmit
→ EXIT=0 (0 errors)
```

## Isolated database

| Step | Result |
|------|--------|
| Create `zharfa_wave21` | OK |
| `prisma migrate deploy` (all migrations incl. wave_a_refund + AI Studio) | OK |
| `tsx prisma/seed.ts` | OK (OWNER `09120000000`, catalog, PAID fixtures) |
| Production DB | **not** migrated |

## Runtime smoke

| Check | Result |
|-------|--------|
| Admin `:3100` hostname `localhost` | Ready; relative `x-middleware-rewrite` |
| Admin bound `127.0.0.1` | **FAIL** — 307 self-loop (Next 16 / next-intl) |
| API `:4100` + `zharfa_wave21` | health 200 |
| OTP request/verify (DEV OTP in API log) | PASS |
| BFF `/api/admin/orders` | 200 (was 500 on stale `zharfa` missing `adminRefundDecidedAt`) |
| BFF courses, coupons, staff, roles, settings, AI Studio, analytics/revenue, withdrawals, articles, vod-ops, gateways | 200 |

## Authenticated browser (OWNER)

| Route | Result | Evidence |
|-------|--------|----------|
| `/` dashboard | Real KPIs (PAID income, tickets, licenses) | `screenshots/dashboard-light.png` |
| `/orders` | 12 rows, Toman labels, filters | `screenshots/orders-light.png` |
| `/settings` | Full editor, payments editable + env-locked secrets | `screenshots/settings-payments-light.png` |
| `/ai-studio/settings` | Key field empty-by-default, budgets, test/clear | `screenshots/ai-studio-settings-light.png` |

## Pending

- API / web / worker package typechecks
- Production builds
- RBAC STAFF denial suite
- Light/Dark + 1440 / 1280 / 768 / 390 viewport matrix for all 75 routes
- Mutation click-through for coupons create, course publish, ticket reply, settlement approve
