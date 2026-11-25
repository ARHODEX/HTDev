# TailAdmin Source Adoption — Architecture Decision

## Decision

DXCode Admin frontend foundation is replaced by the **actual** TailAdmin Free Next.js Admin Dashboard source (MIT), not a CSS approximation of TailAdmin.

| Item | Value |
|------|-------|
| Upstream | https://github.com/TailAdmin/free-nextjs-admin-dashboard |
| Vendored | `third_party/free-nextjs-admin-dashboard` + `apps/admin` |
| License | MIT — `apps/admin/third_party/TAILADMIN_LICENSE` |
| App package | `@zharfa/admin` |
| Stack | Next.js **16.4.x**, React **19.3**, Tailwind CSS **4**, ApexCharts, TanStack Table |
| Runtime | `pnpm --filter @zharfa/web dev` → http://localhost:3000/admin (internal loopback :3100) |

## Why a separate `apps/admin`

- TailAdmin requires Next 16 + Tailwind 4.
- Storefront `apps/web` remains on the existing DXCode CSS design system (Next 15) without a forced dual-framework collision.
- Admin becomes a genuine TailAdmin application; DXCode APIs/auth/RBAC stay on NestJS + shared session cookies / BFF.

## Compatibility resolution (explicit)

| Concern | Resolution |
|---------|------------|
| Next 15 vs 16 | Admin app uses Next 16 (TailAdmin). Web storefront stays Next 15 until a later migration. |
| Tailwind | Enabled **only** in `@zharfa/admin` (real TailAdmin PostCSS/Tailwind 4). |
| Auth | Same HttpOnly `zharfa_session` + Nest OWNER/STAFF guards; OTP via `/api/auth/otp/*`; admin BFF proxy `/api/admin/[...path]`. |
| Routes | New IA under TailAdmin `(admin)` layouts; all 75 former `/admin/*` capabilities mapped (paths drop the `/admin` prefix inside the admin app). |
| Charts | Real ApexCharts (`admin-charts.tsx`) fed from Nest analytics — no fake series. |
| Turbopack | `turbopack.root` = monorepo root so pnpm-hoisted `next` resolves. |
| Locale | `fa` only, RTL, IRANSans, `localePrefix: never`. |

## Current delivery status

1. **Foundation** — TailAdmin app boots on :3100; fa RTL; DXCode sidebar IA; Light/Dark ThemeProvider intact.
2. **Auth + BFF** — `requireAdminPage` + RBAC path mapping; OTP sign-in; admin JSON proxy.
3. **Routes** — All **75** web admin routes accounted for under `@zharfa/admin` with real Nest fetchers (no mock datasets).
4. **Depth** — List/detail commerce & education modules use TailAdmin Card/Table compositions; AI Studio / some analytics surfaces still expose live API JSON workspaces pending richer TailAdmin form/table compositions.
5. **Auth UX** — Unauthenticated access redirects to `/signin?next=…` (insufficient RBAC still `notFound`).
6. **QA remaining** — Authenticated Light/Dark walkthrough of all 75 routes; port remaining mutation UIs (course curriculum, ticket reply, gateway PATCH, SpotPlayer retry, VOD cutover).

## Non-goals

- Decorating old `apps/web/app/admin` pages with TailAdmin class names.
- Claiming completion from a few screenshots.
- Changing Nest financial / RBAC / AI Studio business rules.

## Boot

```bash
pnpm --filter @zharfa/web dev
# → http://localhost:3000/admin  (OWNER/staff; others see «در دسترس نیست»)
```

`apps/web` mounts this app same-origin at `/admin` (basePath + rewrite). See `SINGLE_ADMIN.md`. Do not decorate or revive the Disinab `AdminShell`.
