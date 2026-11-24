# DXCode Admin — Initial Audit (Phase 0)

| Field | Value |
|-------|-------|
| **Audit date** | 2026-11-25 |
| **Worktree** | `/Users/dn/Desktop/htdev-admin-tailadmin` |
| **Branch** | `feat/dxcode-admin-tailadmin-unification` |
| **Baseline SHA** | `d508dc1acd043ecaec334685170e56507f8af42d` (Wave 18 tip, clean tree) |
| **Parent Wave 18 worktree** | `/Users/dn/Desktop/htdev-ai-studio-wave-18-seo-intelligence` (untouched) |
| **Push / Production** | Not performed |

## Git safety findings

| Worktree | Branch / HEAD | Dirty? | Action |
|----------|---------------|--------|--------|
| Wave 18 | `feat/dxcode-ai-studio-wave-18-seo-intelligence` @ `d508dc1` | Clean | **Selected baseline** |
| Wave 17 | `…wave-17…` @ `ab35dfd` | Dirty (`WAVE_17_CHECKPOINT.md`) | Untouched |
| Wave 16 | `feat/dxcode-ai-studio` @ `01b66c6` | Dirty | Untouched |
| Wave 15 tip on `origin/main` | `1b02cf4` | N/A | Older than Wave 18 feature tip |

Baseline selection rationale: Wave 18 is the latest approved AI Studio + admin surface with a **clean** working tree and includes all `/admin/ai-studio/**` SEO routes required by the brief.

## Technology stack (verified)

| Layer | Version / notes |
|-------|-----------------|
| Monorepo | `zharfa` · pnpm `10.33.4` · workspaces `apps/*`, `packages/*` |
| Next.js (web) | `^15.3.3` |
| React | `^19.1.0` |
| TypeScript | `^5.8.3` |
| NestJS (api) | `^11.1.3` |
| Prisma | via `@zharfa/database` |
| **Tailwind CSS** | **Not installed** in DXCode web |
| UI package | `@zharfa/ui` — CSS tokens + few primitives (Button, Field, Dialog, Badge, Notice, CourseCard) |
| Admin CSS | Custom scoped `.dx-control` / `--dxc-*` in `apps/web/app/admin/admin-control.css` |
| Global tokens | `packages/ui/src/tokens.css` (`--zharfa-*`, IRANSans, light/dark) |
| Charts | Custom `apps/web/components/admin/charts.tsx` (no ApexCharts dependency today) |
| Auth | Session cookie + middleware OWNER/STAFF (`ADMIN_RBAC_V1`) |
| RBAC | `apps/web/lib/admin-rbac.ts` + Nest permission guards; frontend visibility ≠ authorization |

## Existing Admin architecture

### Shell

- `apps/web/app/admin/layout.tsx` → `requireAdmin()` + `AdminShell` + operational signals.
- `apps/web/components/admin/admin-shell.tsx` — client shell: collapsible sidebar, mobile drawer, breadcrumbs, theme toggle, logout, permission-filtered `ADMIN_MENU`, signal rail.
- Collapse preference key: `dxc-admin-sidebar-collapsed`.
- RTL: `html { direction: rtl }` globally; shell uses logical properties extensively (`border-inline-end`, etc.).

### Design primitives already present

Under `apps/web/components/admin/control/`:

- `AdminSurface`, `AdminPageHeader`, `AdminSectionHeader`, `AdminBreadcrumb`, `AdminKpiStat`, status/empty/error helpers
- `data-table.tsx`, focus trap, signal rail

AI Studio additionally uses **Disinab** plates (`components/disinab.tsx`) inside the same shell — a second visual dialect that must be reconciled under one Admin Design System (Disinab content accents OK; shell chrome must stay unified).

### Navigation

`admin-nav.ts` — 8 Persian IA groups, ~59 href entries covering operational modules + AI Studio hub links. Nested AI Studio routes exist as pages even when not all appear as top-level nav items.

## Admin route inventory

**Total `page.tsx` routes discovered: 75**

### Dashboard (1)\n\n- `/admin`\n\n### Analytics (4)\n\n- `/admin/analytics/courses`\n- `/admin/analytics/realtime`\n- `/admin/analytics/revenue`\n- `/admin/analytics/traffic`\n\n### Education (14)\n\n- `/admin/categories/[id]`\n- `/admin/categories/new`\n- `/admin/categories`\n- `/admin/courses/[id]`\n- `/admin/courses/new`\n- `/admin/courses`\n- `/admin/paths/[pathId]`\n- `/admin/paths/[pathId]/steps/[stepId]`\n- `/admin/paths/[pathId]/steps/new`\n- `/admin/paths/new`\n- `/admin/paths`\n- `/admin/topics/[id]`\n- `/admin/topics/new`\n- `/admin/topics`\n\n### Instructors (4)\n\n- `/admin/instructor-sessions/[id]`\n- `/admin/instructor-sessions`\n- `/admin/instructors/[id]`\n- `/admin/instructors`\n\n### Commerce (8)\n\n- `/admin/coupons/[id]`\n- `/admin/coupons/new`\n- `/admin/coupons`\n- `/admin/orders/[id]`\n- `/admin/orders`\n- `/admin/payments`\n- `/admin/settlements`\n- `/admin/transactions`\n\n### Customers (4)\n\n- `/admin/customers/[id]`\n- `/admin/customers`\n- `/admin/tickets/[id]`\n- `/admin/tickets`\n\n### Content (7)\n\n- `/admin/cms`\n- `/admin/journal/[id]`\n- `/admin/journal/automation`\n- `/admin/journal/new`\n- `/admin/journal`\n- `/admin/seo/google`\n- `/admin/seo`\n\n### Video & Media (5)\n\n- `/admin/spotplayer`\n- `/admin/vod-migration`\n- `/admin/vod-ops/assets`\n- `/admin/vod-ops/jobs`\n- `/admin/vod-ops`\n\n### AI Studio (21)\n\n- `/admin/ai-studio/articles`\n- `/admin/ai-studio/audit`\n- `/admin/ai-studio/cannibalization`\n- `/admin/ai-studio/clusters`\n- `/admin/ai-studio/competitors`\n- `/admin/ai-studio/content-gaps`\n- `/admin/ai-studio/courses`\n- `/admin/ai-studio/google`\n- `/admin/ai-studio/history`\n- `/admin/ai-studio/internal-links`\n- `/admin/ai-studio/keywords`\n- `/admin/ai-studio/opportunities`\n- `/admin/ai-studio`\n- `/admin/ai-studio/planner`\n- `/admin/ai-studio/research`\n- `/admin/ai-studio/review`\n- `/admin/ai-studio/seo-intelligence`\n- `/admin/ai-studio/settings`\n- `/admin/ai-studio/strategy`\n- `/admin/ai-studio/technical-audit`\n- `/admin/ai-studio/topic-map`\n\n### System (7)\n\n- `/admin/account`\n- `/admin/activity`\n- `/admin/integrations`\n- `/admin/roles`\n- `/admin/security`\n- `/admin/settings`\n- `/admin/staff`\n\n## TailAdmin reference inspected

| Item | Value |
|------|-------|
| Repo | https://github.com/TailAdmin/free-nextjs-admin-dashboard |
| Local clone | `/tmp/tailadmin-free-nextjs-admin-dashboard` @ `8075866` |
| License | MIT (copied to `third_party/TAILADMIN_LICENSE.txt`) |
| Next | `^16.4.6` |
| React | `^19.3.1` |
| Tailwind | `^4.1.17` |
| UI stack | Base UI + CVA + Tailwind utility classes; ApexCharts |
| RTL | Present in component classnames (`rtl:` variants) |

## Compatibility report (critical)

| Concern | Assessment |
|---------|------------|
| Blind replace DXCode app with TailAdmin starter | **Forbidden / incompatible** — would destroy monorepo, Nest BFF, RBAC, and Wave 11–18 work |
| Add Tailwind v4 + Next 16 to match TailAdmin | **High risk** — lockfile churn, App Router differences, dual CSS paradigms |
| Port TailAdmin **patterns** into `--dxc-*` / Admin Shell | **Recommended** — preserve Next 15 + custom CSS; adopt density, header composition, sidebar IA, table chrome, feedback states |
| Introduce ApexCharts globally | **Avoid by default** — keep existing charts; lazy-load only if a route needs it |
| Duplicate `@zharfa/ui` with Tailwind component library | **Avoid** — extend `control/` + `shell/` + tokens instead |

## Integration risks

1. **Dual visual dialects** — Premium Control (`.dx-control`) vs Disinab AI Studio heroes; must unify shell chrome while allowing content accents.
2. **No Tailwind** — all TailAdmin ports must be CSS/component rewrites, not class copy-paste.
3. **RBAC** — shell nav filtering must continue to call `canAccessAdminPath`; Nest guards unchanged.
4. **75 routes** — full visual migration is large; prioritize shell + shared primitives so every route inherits consistency even before per-page polish.
5. **Fake UI risk** — TailAdmin demo notifications/search must not be copied as decorative fakes; wire only real badge/signal sources already in DXCode.
6. **Dependency integrity** — do not upgrade Next/React solely for TailAdmin parity.

## Recommended integration strategy

1. Keep Next 15 / React 19 / pnpm lockfile; **do not** adopt Tailwind 4.
2. Extract Admin Shell into `components/admin/shell/*` mirroring TailAdmin layout responsibilities (sidebar, topbar, mobile nav) while preserving DXCode auth/RBAC.
3. Extend `--dxc-*` tokens for TailAdmin-like density (header height, card radius, table borders) mapped to DXCode brand colors.
4. Strengthen shared `control/` primitives (page container, filter bar, empty/error/loading) as the single page-building API.
5. Migrate routes to always use `AdminPageHeader` + `AdminSurface` / shared table; fold Disinab into content sections, not competing shells.
6. Document guidelines for future modules.

## Explicit non-actions (Phase 0)

- No dependency installs yet beyond audit tooling.
- No Production / push.
- No modifications to Wave 16–18 worktrees.
