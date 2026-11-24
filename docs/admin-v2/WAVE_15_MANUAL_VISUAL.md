# Wave 15 — Authenticated Visual Acceptance (BLOCKING)

Wave 13 browser gate remains **OPEN**. This package is the exact manual execution plan for Gate E.

## Environment

| Item | Value |
| --- | --- |
| Worktree | `/Users/dn/Desktop/htdev-admin-v2-wave-15-staging-integration` |
| Web | `http://127.0.0.1:3032` (prod standalone) |
| API | `http://127.0.0.1:4032` |
| DB | `zharfa_wave15_test` |
| Do not use | Wave 13 `:3031`/`:4031` |

Start (from worktree, with `/tmp/w15-runtime.env` or equivalent):

```bash
set -a; source /tmp/w15-runtime.env; set +a
(cd apps/api && node dist/main.js) &
(cd apps/worker && node dist/main.js) &
(cd apps/web/.next/standalone/apps/web && PORT=3032 HOSTNAME=127.0.0.1 node server.js) &
```

Bootstrap: `pnpm --filter @zharfa/database exec tsx ../../scripts/wave15-rbac-bootstrap.ts`

## Identities (OTP via device SMS or DEV OTP log when `ALLOW_INSECURE_HTTP=true`)

| Role | Phone |
| --- | --- |
| OWNER | `09120000000` |
| Content | `09120001001` |
| Finance | `09120001002` |
| Empty STAFF | `09120001005` |

Never screenshot cookies, OTP codes, or real customer PII.

## Viewports

- Desktop 1440 / 1280
- Tablet 768
- Mobile 390

## Checklist (each role)

1. Login → `/admin` premium nav + RTL
2. Mobile sidebar open/close
3. Courses list → editor → publish control visibility by role
4. Orders drawer / finance pages (Finance OK, Content denied)
5. Staff & Roles (OWNER only mutations)
6. Access-denied / not-found presentation for empty STAFF
7. Loading / empty / error states on customers + tickets
8. Keyboard tab order on filter bars and primary CTAs

Capture screenshots named: `w15-<role>-<route>-<viewport>.png` into a local (untracked) folder.

## Gate status

Until real browser evidence from this machine is attached: **FAILED / OPEN** for release.
