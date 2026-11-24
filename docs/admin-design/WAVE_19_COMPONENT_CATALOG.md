# Wave 19 — Component Catalog

Reusable Admin* exports counted in Wave 19: **42** (control + shell).

Import from `@/…/components/admin/control` (barrel `index.ts`) or shell paths as used by the layout.

## Layout

| Component | File | Notes |
|-----------|------|-------|
| `AdminPageContainer` | `control/primitives.tsx` | Required page wrapper |
| `AdminPageHeader` | primitives | Eyebrow / title / description / actions |
| `AdminSection` | primitives | Optional titled section |
| `AdminSectionHeader` | primitives | In-surface headings |
| `AdminSurface` | primitives | Primary content plate |
| `AdminContentGrid` | primitives | `cols` 1–4 |
| `AdminWorkspaceLayout` | primitives | Optional sidebar column |
| `AdminBreadcrumb` / `AdminBreadcrumbs` | primitives | Alias export for catalog name |
| `AdminInfoSection` | primitives | Titled surface body |
| `AdminDetailPanel` | primitives | Detail sidebar/body |

## Navigation (shell)

| Component | File |
|-----------|------|
| `AdminSidebar` | `shell/admin-sidebar.tsx` |
| `AdminTopbar` | `shell/admin-topbar.tsx` |
| `AdminCommandSearch` | `shell/admin-command-search.tsx` |
| `AdminShell` | `admin-shell.tsx` |

Mobile drawer behavior remains inside `AdminShell` / sidebar responsive CSS.

## Data

| Component | File |
|-----------|------|
| `AdminDataTable` | `control/data-table.tsx` |
| `AdminFilterBar` | data-table |
| `AdminPagination` | data-table |
| `AdminListCapNotice` | list-cap-notice |

Row/bulk actions continue to use existing operation components (`orders-operations`, etc.) rather than fake bulk APIs.

## Metrics / signals

| Component | File |
|-----------|------|
| `AdminKpiStat` | primitives |
| `AdminMetricComparison` | primitives |
| `AdminChartContainer` | primitives |
| `AdminActivityTimeline` | primitives |
| `AdminAuditTimeline` | primitives |
| `AdminSignalPanel` | primitives |
| `AdminSignalRail` | signal-rail |

## Forms

| Component | File |
|-----------|------|
| `AdminFormField` | `control/forms.tsx` |
| `AdminInput` / `AdminSelect` / `AdminTextarea` / `AdminDatePicker` | forms |
| `AdminFormActions` | primitives |
| `AdminValidationMessage` | forms |

`@zharfa/ui` `Field` / `Button` remain valid inside surfaces for existing editors.

## Feedback

| Component | File |
|-----------|------|
| `AdminStatusBadge` / `AdminStatusIndicator` | primitives |
| `AdminLoadingState` / `AdminSkeleton` | primitives |
| `AdminEmptyState` / `AdminErrorState` | primitives |

## Overlays

| Component | File |
|-----------|------|
| `AdminDialog` / `AdminConfirmDialog` | `control/overlays.tsx` |
| `AdminDrawer` | overlays |
| `AdminDropdown` / `AdminTooltip` | overlays |

Focus trapping via `useFocusTrap`.
