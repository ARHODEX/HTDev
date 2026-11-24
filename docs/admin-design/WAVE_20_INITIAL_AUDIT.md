# Wave 20 — Initial Audit

| Field | Value |
|-------|-------|
| Worktree | `/Users/dn/Desktop/htdev-admin-wave-20-admin-redesign` |
| Branch | `feat/dxcode-admin-wave-20-admin-redesign` |
| Baseline | `9630b86` (Wave 19 tip) |
| Parent Wave 19 | `/Users/dn/Desktop/htdev-admin-wave-19-visual-completion` — untouched |
| Route count | **75** `apps/web/app/admin/**/page.tsx` |

## Stack (verified)

| Item | Value |
|------|-------|
| Next.js | `^15.3.3` (`apps/web/package.json`) |
| React | `^19.1.0` |
| TypeScript | `^5.8.3` |
| CSS system | Global CSS + scoped `.dx-control` admin tokens; `@zharfa/ui` tokens |
| Tailwind | **Not installed** — do not introduce |
| Charts | Custom SVG/`LineChart`/`BarBreakdown` in `components/admin/charts.tsx` (CSS vars) |
| Forms | `@zharfa/ui` Field/Button + Wave 19 `AdminForm*` primitives |
| Icons | Inline SVG + `AdminNavIcon` |
| Persian font | IRANSans via `--zharfa-font-persian` |
| Layout | `AdminShell` → `AdminSidebar` + `AdminTopbar` + main |
| Navigation | RBAC-filtered groups in sidebar + command search |
| Design tokens | `--dxc-*` (admin, currently dark-hardcoded) + `--zharfa-*` (site, already light/dark) |
| Theme toggle | Exists (`ThemeToggle`, `data-theme`, `localStorage` key `zharfa-theme`) |

## Critical finding

Site-wide light/dark already works for storefront tokens (`packages/ui/src/tokens.css`).

Admin `.dx-control` **hardcodes dark navy** (`--dxc-void`, `--dxc-base`, …) and does **not** remap under `[data-theme="light"]`. Result: toggling theme leaves the admin panel looking like a dark-only product with partial Disinab light overrides — not a real dual-theme control center.

## Wave 19 state

- All 75 routes use `AdminPageContainer` + shared shell.
- Bodies are “migrated” to shared primitives, but composition is still dense, uneven, and dark-biased.
- Sample Gate for Wave 20: **do not** mass-migrate all 75 until sample pages are visually approved.

## Sample set for Phase 4 (Gate)

1. `/admin` — Dashboard  
2. `/admin/orders`, `/admin/orders/[id]`  
3. `/admin/courses`, `/admin/courses/[id]`  
4. `/admin/analytics/revenue`  
5. `/admin/ai-studio`, `/admin/ai-studio/articles`, `/admin/ai-studio/review`  
6. `/admin/staff`, `/admin/roles`  

## Constraints carried forward

- No Tailwind / Next 16 migration  
- No Product logic / RBAC / finance / AI Studio API changes  
- No Production deploy / remote push  
- Preserve MIT TailAdmin attribution under `third_party/`  
