# Wave 19 — Design System

## Foundation

Wave 19 extends the TailAdmin-inspired DXCode Admin Control system — **not** a second UI framework.

- Tokens: `--dxc-*` under `.dx-control`, composed with `--zharfa-*`
- No Tailwind, no ApexCharts-for-looks, no Next 16 migration
- MIT TailAdmin attribution preserved under `third_party/`

## Layout hierarchy

| Layer | Primitive | Role |
|-------|-----------|------|
| App chrome | `AdminShell` + `AdminSidebar` / `AdminTopbar` / command search | Sticky RTL shell |
| Page | `AdminPageContainer` | Vertical rhythm for every route |
| Header | `AdminPageHeader` + `AdminBreadcrumb(s)` | Title, description, primary actions |
| Section | `AdminSection` / `AdminSectionHeader` | One job per block |
| Surface | `AdminSurface` | Raised plate (hairline + soft shadow) |
| Grid | `AdminContentGrid` | 1–4 column responsive grids |
| Workspace | `AdminWorkspaceLayout` | Main + optional side rail |

## Data & metrics

- `AdminDataTable`, `AdminFilterBar`, `AdminPagination`
- `AdminKpiStat`, `AdminMetricComparison`, `AdminChartContainer`
- `AdminActivityTimeline`, `AdminAuditTimeline`, `AdminSignalPanel` / `AdminSignalRail`

## Forms & feedback

- `AdminFormField`, `AdminInput`, `AdminSelect`, `AdminTextarea`, `AdminDatePicker`, `AdminFormActions`, `AdminValidationMessage`
- `AdminStatusBadge`, `AdminStatusIndicator`, `AdminLoadingState`, `AdminEmptyState`, `AdminErrorState`, `AdminSkeleton`

## Overlays

- `AdminDialog`, `AdminConfirmDialog`, `AdminDrawer` (focus trap + Escape)
- `AdminDropdown`, `AdminTooltip`

## CSS consolidation

New Wave 19 rules live in `apps/web/app/admin/admin-control.css`:

- Content grids, workspace split, badges
- Form controls + validation tones
- Dialog / drawer / dropdown / tooltip
- Activity timeline
- `.admin-panel` aliased to surface hierarchy (no page-local one-off plates)

## RTL / typography

- Logical properties for drawers and dropdowns
- Persian UI copy; `dir="ltr"` on technical IDs, emails, secrets masks, endpoints
- Font stack remains `--zharfa-font-persian` (IRANSans)

## Do not

- Introduce purple-on-white or cream/terracotta themes
- Per-page CSS token forks
- Client-only authorization as the security boundary
