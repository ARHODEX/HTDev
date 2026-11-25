# DXCode Admin Design System Guidelines

Premium glass surfaces (sign-in, 404, editor plate, analytics folio) are named **DXCodeGlassTheme** — see `DXCodeGlassTheme.md`. That system coexists with Disinab on the public web.

## One shell, one vocabulary

Every `/admin/**` page renders inside `AdminShell` (`apps/web/app/admin/layout.tsx`).

Do **not** invent a second sidebar, topbar, or page chrome.

## Building a page

```tsx
import {
  AdminPageContainer,
  AdminPageHeader,
  AdminSurface,
  AdminEmptyState,
  AdminErrorState,
  AdminFilterBar,
} from "../../components/admin/control/primitives";

export default async function Page() {
  await requireAdminPage("/admin/…");
  return (
    <AdminPageContainer>
      <AdminPageHeader title="…" description="…" actions={…} />
      <AdminFilterBar>{/* real filters */}</AdminFilterBar>
      <AdminSurface>{/* tables / forms */}</AdminSurface>
    </AdminPageContainer>
  );
}
```

## Tokens

- Brand / theme: `packages/ui/src/tokens.css` (`--zharfa-*`)
- Admin chrome density: `apps/web/app/admin/admin-control.css` (`--dxc-*`, scoped under `.dx-control`)
- Prefer CSS logical properties (`margin-inline`, `border-inline-end`) for RTL.

## Components to reuse

| Need | Use |
|------|-----|
| Page frame | `AdminPageContainer` |
| Title row | `AdminPageHeader` |
| Card/surface | `AdminSurface` |
| KPI | `AdminKpiStat` |
| Table | `control/data-table` + `.dxc-table` |
| Empty / error / loading | `AdminEmptyState` / `AdminErrorState` / `AdminLoadingState` |
| Buttons / fields | `@zharfa/ui` `Button`, `Field`, `Notice`, `Dialog` |
| AI Studio accents | Disinab plates **inside** content only — never a second shell |

## Forbidden

- Fake notifications, fake search hits, fabricated chart metrics.
- Page-local button colors that bypass tokens.
- Hiding RBAC behind CSS only — Nest/BFF must enforce.
- Adding Tailwind solely to copy TailAdmin classnames.

## TailAdmin heritage

Layout density and topbar/sidebar IA are adapted from TailAdmin (MIT). See `third_party/TAILADMIN_NOTICE.md`.
