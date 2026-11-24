# Wave 19 Initial Audit

| Field | Value |
|-------|-------|
| Worktree | `/Users/dn/Desktop/htdev-admin-wave-19-visual-completion` |
| Branch | `feat/dxcode-admin-wave-19-visual-completion` |
| Baseline | `a3dc2ed8e260f972c6befa7b970c35fb99977777` |
| Parent TailAdmin worktree | `/Users/dn/Desktop/htdev-admin-tailadmin` (untouched, clean) |
| Route count | 75 |

> **Post-migration note:** After Wave 19 body work, all 75 routes classify as FULLY_MIGRATED under the definition in `WAVE_19_ROUTE_MIGRATION.md`. The table below is the **Phase 0 baseline** snapshot before those changes.

## Classification (page body inspection)

| Status | Count | Meaning |
|--------|------:|---------|
| FULLY_MIGRATED | 28 | Shared header + surface/table/KPI patterns |
| PARTIALLY_MIGRATED | 30 | Shared pieces incomplete (often missing container or surface) |
| SHELL_ONLY | 15 | Header only / editor chrome without surface system |
| NEEDS_REFACTOR | 2 | Thin page wrappers without design-system markup |

## Priority notes

- P0 list pages (orders/courses/customers/transactions/settlements) already use `AdminDataTable`/`AdminFilterBar`/`AdminSurface` — Wave 19 upgrades them with `AdminPageContainer`, denser workspace chrome, and KPI strips where data exists.
- Editor routes (`*/new`, `*/[id]`) need `AdminPageContainer` + `AdminSurface` around forms.
- AI Studio pages have container/header but Disinab-only bodies — wrap panels in `AdminSurface` for shell consistency without removing Disinab content accents.
- `integrations` and `seo/google` are client content modules without page-level DS wrappers.

## Full inventory

| Route | Module | Status | Markers |
|-------|--------|--------|---------|
| `/admin/account` | System | PARTIALLY_MIGRATED | header,surface |
| `/admin/activity` | System | FULLY_MIGRATED | header,surface,table,filter |
| `/admin/ai-studio/articles` | AI Studio | PARTIALLY_MIGRATED | container,header,surface |
| `/admin/ai-studio/audit` | AI Studio | PARTIALLY_MIGRATED | container,header,surface |
| `/admin/ai-studio/cannibalization` | AI Studio | PARTIALLY_MIGRATED | container,header |
| `/admin/ai-studio/clusters` | AI Studio | PARTIALLY_MIGRATED | container,header |
| `/admin/ai-studio/competitors` | AI Studio | PARTIALLY_MIGRATED | container,header |
| `/admin/ai-studio/content-gaps` | AI Studio | PARTIALLY_MIGRATED | container,header |
| `/admin/ai-studio/courses` | AI Studio | PARTIALLY_MIGRATED | container,header,surface |
| `/admin/ai-studio/google` | AI Studio | PARTIALLY_MIGRATED | container,header |
| `/admin/ai-studio/history` | AI Studio | FULLY_MIGRATED | container,header,surface,table |
| `/admin/ai-studio/internal-links` | AI Studio | PARTIALLY_MIGRATED | container,header |
| `/admin/ai-studio/keywords` | AI Studio | PARTIALLY_MIGRATED | container,header |
| `/admin/ai-studio/opportunities` | AI Studio | PARTIALLY_MIGRATED | container,header |
| `/admin/ai-studio` | AI Studio | FULLY_MIGRATED | container,header,surface,kpi,table |
| `/admin/ai-studio/planner` | AI Studio | PARTIALLY_MIGRATED | container,header,surface |
| `/admin/ai-studio/research` | AI Studio | PARTIALLY_MIGRATED | container,header,surface |
| `/admin/ai-studio/review` | AI Studio | PARTIALLY_MIGRATED | container,header,surface |
| `/admin/ai-studio/seo-intelligence` | AI Studio | PARTIALLY_MIGRATED | container,header |
| `/admin/ai-studio/settings` | AI Studio | FULLY_MIGRATED | container,header,surface |
| `/admin/ai-studio/strategy` | AI Studio | PARTIALLY_MIGRATED | container,header |
| `/admin/ai-studio/technical-audit` | AI Studio | PARTIALLY_MIGRATED | container,header |
| `/admin/ai-studio/topic-map` | AI Studio | PARTIALLY_MIGRATED | container,header |
| `/admin/analytics/courses` | Analytics | PARTIALLY_MIGRATED | header,table |
| `/admin/analytics/realtime` | Analytics | SHELL_ONLY | header |
| `/admin/analytics/revenue` | Analytics | FULLY_MIGRATED | header,surface,kpi,table |
| `/admin/analytics/traffic` | Analytics | FULLY_MIGRATED | header,surface,kpi,table |
| `/admin/categories/[id]` | Education | SHELL_ONLY | header |
| `/admin/categories/new` | Education | SHELL_ONLY | header |
| `/admin/categories` | Education | FULLY_MIGRATED | header,surface,table |
| `/admin/cms` | Content | PARTIALLY_MIGRATED | header,surface |
| `/admin/coupons/[id]` | Commerce | SHELL_ONLY | header |
| `/admin/coupons/new` | Commerce | SHELL_ONLY | header |
| `/admin/coupons` | Commerce | FULLY_MIGRATED | header,surface,table |
| `/admin/courses/[id]` | Education | SHELL_ONLY | header |
| `/admin/courses/new` | Education | SHELL_ONLY | header |
| `/admin/courses` | Education | PARTIALLY_MIGRATED | header,surface,filter |
| `/admin/customers/[id]` | Customers | PARTIALLY_MIGRATED | header,table |
| `/admin/customers` | Customers | FULLY_MIGRATED | header,surface,table,filter |
| `/admin/instructor-sessions/[id]` | Instructors | PARTIALLY_MIGRATED | header,surface |
| `/admin/instructor-sessions` | Instructors | FULLY_MIGRATED | header,surface,table,filter |
| `/admin/instructors/[id]` | Instructors | FULLY_MIGRATED | header,surface,table |
| `/admin/instructors` | Instructors | FULLY_MIGRATED | header,surface,table,filter |
| `/admin/integrations` | System | NEEDS_REFACTOR | — |
| `/admin/journal/[id]` | Content | SHELL_ONLY | header |
| `/admin/journal/automation` | Content | FULLY_MIGRATED | header,surface,kpi,table |
| `/admin/journal/new` | Content | SHELL_ONLY | header |
| `/admin/journal` | Content | FULLY_MIGRATED | header,surface,kpi,table,filter |
| `/admin/orders/[id]` | Commerce | FULLY_MIGRATED | header,surface,table |
| `/admin/orders` | Commerce | PARTIALLY_MIGRATED | header,surface,filter |
| `/admin` | Dashboard | FULLY_MIGRATED | container,header,surface,kpi |
| `/admin/paths/[pathId]` | Education | PARTIALLY_MIGRATED | header,table |
| `/admin/paths/[pathId]/steps/[stepId]` | Education | SHELL_ONLY | header |
| `/admin/paths/[pathId]/steps/new` | Education | SHELL_ONLY | header |
| `/admin/paths/new` | Education | SHELL_ONLY | header |
| `/admin/paths` | Education | FULLY_MIGRATED | header,surface,table |
| `/admin/payments` | Commerce | FULLY_MIGRATED | header,surface,table |
| `/admin/roles` | System | PARTIALLY_MIGRATED | header,surface |
| `/admin/security` | System | FULLY_MIGRATED | header,surface,kpi,table |
| `/admin/seo/google` | Content | NEEDS_REFACTOR | — |
| `/admin/seo` | Content | FULLY_MIGRATED | header,surface,kpi,table |
| `/admin/settings` | System | SHELL_ONLY | header |
| `/admin/settlements` | Commerce | FULLY_MIGRATED | header,surface,table,filter |
| `/admin/spotplayer` | Video & Media | FULLY_MIGRATED | header,surface,kpi,table,filter |
| `/admin/staff` | System | PARTIALLY_MIGRATED | header,surface |
| `/admin/tickets/[id]` | Customers | PARTIALLY_MIGRATED | header,surface |
| `/admin/tickets` | Customers | FULLY_MIGRATED | header,surface,table,filter |
| `/admin/topics/[id]` | Education | SHELL_ONLY | header |
| `/admin/topics/new` | Education | SHELL_ONLY | header |
| `/admin/topics` | Education | FULLY_MIGRATED | header,surface,table,filter |
| `/admin/transactions` | Commerce | FULLY_MIGRATED | header,surface,table,filter |
| `/admin/vod-migration` | Video & Media | FULLY_MIGRATED | header,surface,kpi,table,filter |
| `/admin/vod-ops/assets` | Video & Media | FULLY_MIGRATED | header,surface,table,filter |
| `/admin/vod-ops/jobs` | Video & Media | FULLY_MIGRATED | header,surface,table,filter |
| `/admin/vod-ops` | Video & Media | PARTIALLY_MIGRATED | header,table,filter |
