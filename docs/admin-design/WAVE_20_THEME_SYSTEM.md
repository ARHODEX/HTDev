# Wave 20 — Theme System

## Architecture

- Document attribute: `data-theme="light" | "dark"` on `<html>`
- Persistence: `localStorage["zharfa-theme"]`
- FOUC prevention: `beforeInteractive` script in `app/layout.tsx`
- Default when unset: **OS preference** (`prefers-color-scheme`)
- Manual toggle: existing `ThemeToggle` in admin topbar (and site chrome)

## Admin tokens

Scoped under `.dx-control`:

| Token | Role |
|-------|------|
| `--dxc-void` | App canvas |
| `--dxc-base` | Sidebar / topbar base |
| `--dxc-raised` / `--dxc-elevated` / `--dxc-panel` | Surfaces |
| `--dxc-border*` | Hairlines |
| `--dxc-text*` | Typography |
| `--dxc-cobalt` / `--dxc-cyan` | Brand accents |
| `--dxc-success` / `--dxc-warning` / `--dxc-danger` | Status |

Semantic aliases: `--admin-bg`, `--admin-surface`, `--admin-surface-raised`, `--admin-border`, `--admin-text`, `--admin-text-muted`, `--admin-primary`, status colors.

`[data-theme="light"] .dx-control` remaps the full set to a TailAdmin-like light gray/white plate.

Site `--zharfa-*` tokens already switch in `packages/ui/src/tokens.css`; Wave 20 aligns admin `--dxc-*` so the control center is not dark-only.

## Requirements status

| Requirement | Status |
|-------------|--------|
| Real Light + Dark | Implemented at token layer |
| Persist after refresh | PASS (existing storage) |
| No FOUC | PASS (init script + system fallback) |
| Charts use CSS vars | PASS (`--zharfa-chart-*` / dxc) |
| Sample pages themed | Implemented — visual proof **PENDING** |
| All 75 routes | **NOT YET** — Sample Gate open |
