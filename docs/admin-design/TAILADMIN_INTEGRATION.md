# TailAdmin Integration Strategy

## Decision

**Port TailAdmin layout/interaction patterns into DXCode’s existing CSS Design System.**  
Do **not** replace the monorepo with the TailAdmin starter.  
Do **not** adopt Tailwind CSS v4 or Next.js 16 solely for template parity.

| DXCode (baseline `d508dc1`) | TailAdmin free (`8075866`) |
|-----------------------------|----------------------------|
| Next `^15.3.3` | Next `^16.4.6` |
| React `^19.1.0` | React `^19.3.1` |
| No Tailwind | Tailwind `^4.1.17` |
| Custom `--zharfa-*` / `--dxc-*` CSS | Utility-first + Base UI + CVA |
| Nest BFF + RBAC | Demo dashboard |

## What we reuse from TailAdmin (MIT)

Structural ideas (rewritten against DXCode tokens/components):

1. Sticky topbar with sidebar toggle + contextual actions.
2. Collapsible icon sidebar with grouped navigation.
3. Content column: breadcrumb → page header → surfaces.
4. Dense card / table chrome and focus-visible affordances.
5. Theme toggler placement in the topbar.
6. Mobile drawer + scrim pattern.
7. Optional command/search that filters **real** nav destinations (never fake results).

Attribution: `third_party/TAILADMIN_LICENSE.txt` + `third_party/TAILADMIN_NOTICE.md`.

## What we deliberately do not copy

- ApexCharts demo widgets with fabricated metrics.
- Notification dropdown filled with sample alerts.
- Tailwind class strings / Base UI dependency tree.
- Next 16 app directory layout as a drop-in.
- Decorative buttons without API wiring.

## Implementation mapping

| TailAdmin concept | DXCode target |
|-------------------|---------------|
| `AppSidebar` | `components/admin/shell/admin-sidebar.tsx` |
| `AppHeader` | `components/admin/shell/admin-topbar.tsx` |
| Mobile menu | Existing `useMenuDrawer` + scrim |
| Page chrome | `AdminPageHeader` / `AdminPageContainer` / `AdminSurface` |
| Tables | `control/data-table.tsx` + `.dxc-table` |
| Tokens | Extend `--dxc-*` in `admin-control.css`; keep brand in `tokens.css` |

## Dependency policy

- **Add:** none required for Phase 2–3 shell unification.
- **Retain:** `@zharfa/ui`, existing charts helper.
- **Forbidden without new ADR:** `tailwindcss@4`, `apexcharts` as a global dependency.
