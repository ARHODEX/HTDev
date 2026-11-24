# Component Migration Map

| Area | Before | After (this branch) |
|------|--------|---------------------|
| Shell monolith | `admin-shell.tsx` only | `shell/admin-sidebar.tsx`, `shell/admin-topbar.tsx`, `shell/admin-command-search.tsx` composed by `admin-shell.tsx` |
| Topbar search | None | `AdminCommandSearch` — real RBAC-filtered route search |
| Page frame | ad-hoc `admin-stack` | `AdminPageContainer` (+ AI Studio pages migrated) |
| Primitives | Existing control set | + `AdminLoadingState`, `AdminFilterBar`, `AdminFormActions` |
| CSS | Premium Control | + TailAdmin-inspired sticky topbar / cmd palette / denser surfaces (no Tailwind) |
| Nav | AI Studio hub only | + SEO Intelligence, Keywords, Strategy, Competitors, Technical Audit links |
| Attribution | — | `third_party/TAILADMIN_*` |

## Not introduced

- Tailwind CSS
- ApexCharts
- Base UI / CVA from TailAdmin starter
- Next.js 16 upgrade
