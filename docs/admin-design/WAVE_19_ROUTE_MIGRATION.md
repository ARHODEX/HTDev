# Wave 19 — Route Migration

| Field | Value |
|-------|-------|
| Worktree | `/Users/dn/Desktop/htdev-admin-wave-19-visual-completion` |
| Branch | `feat/dxcode-admin-wave-19-visual-completion` |
| Baseline | `a3dc2ed` (TailAdmin unification tip) |
| Route count | **75** |
| FULLY_MIGRATED | **75** |
| PARTIALLY_MIGRATED | **0** |
| SHELL_ONLY | **0** |
| NEEDS_REFACTOR | **0** |

## Migration definition

A route is **FULLY_MIGRATED** when its page body uses:

1. Shared `AdminShell` (layout — pre-existing), and
2. `AdminPageContainer`, and
3. At least one of: `AdminSurface`, data-table primitives (`AdminDataTable` / `AdminFilterBar`), or legacy `admin-panel` restyled to the Wave 19 surface hierarchy.

A shared header alone is **not** sufficient.

## What changed in Wave 19

- Every `apps/web/app/admin/**/page.tsx` now mounts through `AdminPageContainer`.
- Editor / create routes wrap primary forms in `AdminSurface` (`dxc-editor-shell`) where applicable.
- Thin wrappers (`integrations`, `seo/google`) wrap client `Content` in `AdminPageContainer`; integrations forms use `AdminSurface`.
- AI Studio panel pages wrap studio panels in `AdminSurface` while keeping Disinab content accents.
- Multi-return workspaces (course detail, instructor detail, review studio, path steps) wrap **each** return path.
- Legacy `.admin-panel` inside `.dx-control` inherits surface tokens (border, radius, gradient plate, shadow).

## Module coverage

| Module | Routes | Notes |
|--------|-------:|-------|
| Commerce (orders, transactions, settlements, payments, coupons) | 9 | Tables + detail workspaces + editors |
| Education (courses, categories, topics, paths) | 14 | Directory + editors + curriculum workspace |
| Customers / Instructors / Tickets / Review Studio | 9 | CRM + review + inbox |
| Content (journal, CMS, SEO, automation) | 7 | Directories + editors + Google status honesty |
| Video (VOD ops/assets/jobs, migration, SpotPlayer) | 5 | Ops surfaces + confirmation-ready actions |
| Analytics / Activity / Security | 6 | Charts/KPI + audit table |
| System (settings, integrations, account, staff, roles) | 5 | Forms + RBAC panels unchanged |
| AI Studio | 19 | Command center + research/SEO/review workspaces |
| Dashboard home | 1 | Existing KPI shell |

## Preserved contracts

- RBAC via `requireAdminPage` / Nest guards / BFF — unchanged.
- Pagination remains server-side on list endpoints.
- No fake gateway refunds, settlement automation, or Google metric fabrication.
- No Tailwind / Next.js major upgrade.

## Remaining polish (non-blocking)

- Some large workspaces still use pre-Wave-19 inner chrome (`admin-course-workspace__hero`, etc.) inside the shared container — visually aligned via tokens, not a second design system.
- Authenticated multi-viewport screenshot pack is gated on isolated QA runtime (see `WAVE_19_VISUAL_QA.md`).
