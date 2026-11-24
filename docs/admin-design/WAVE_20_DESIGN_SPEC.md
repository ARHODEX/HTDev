# Wave 20 — Design Spec (Sample Gate)

## Direction

**TailAdmin-inspired Enterprise SaaS Admin** with real Light + Dark themes, RTL Persian UI, and DXCode CSS tokens (no Tailwind migration).

## Shell

- Sticky RTL sidebar with collapse + mobile drawer (existing `AdminShell`)
- Compact topbar: command search, theme toggle, cache purge (RBAC), logout
- Main workspace max width ~1280px, controlled density, hairline surfaces

## Composition rules (samples)

1. One clear page header (title > description > actions)
2. KPI / metric strip only when API data exists
3. Status pill tabs for list filters (Orders, Courses)
4. Single primary data surface for tables — not stacked decorative cards
5. Charts inside `AdminChartContainer`
6. AI Studio may use cyan accent hero (`dxc-ai-hero`) but stays on shared tokens
7. Honest banners for measurement limits — never fake metrics

## Sample routes redesigned this phase

| Route | Changes |
|-------|---------|
| `/admin` | Metric cards, quick actions, chart containers, honest banner |
| `/admin/orders` | Status tabs + polished toolbar/table surface |
| `/admin/orders/[id]` | Workspace hero chrome |
| `/admin/courses` | Publication status tabs |
| `/admin/courses/[id]` | Workspace hero class |
| `/admin/analytics/revenue` | Metric cards, chart containers, methodology banner |
| `/admin/ai-studio` | AI hero + pipeline metrics + quick links |
| `/admin/ai-studio/articles` | AI hero + editor surface |
| `/admin/ai-studio/review` | AI hero + review surface |
| `/admin/staff` | Split directory / audit surfaces |
| `/admin/roles` | Split matrix / audit surfaces |

## Out of scope until Sample Gate approval

Mass redesign of remaining ~64 admin routes.
