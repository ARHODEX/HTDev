# Admin Route Coverage

Baseline: `d508dc1` · Branch: `feat/dxcode-admin-tailadmin-unification`

Status legend:

- `SHELL_OK` — unified AdminShell (sidebar/topbar/command search/RBAC)
- `MIGRATED` — also uses `AdminPageContainer` / shared page header patterns

Total routes: 75

| Route | Group | Status | Notes |
|-------|-------|--------|-------|
| `/admin/account` | System | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/activity` | System | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/ai-studio/articles` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/audit` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/cannibalization` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/clusters` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/competitors` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/content-gaps` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/courses` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/google` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/history` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/internal-links` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/keywords` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/opportunities` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/planner` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/research` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/review` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/seo-intelligence` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/settings` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/strategy` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/technical-audit` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/ai-studio/topic-map` | AI Studio | MIGRATED | AdminPageContainer + shared header |
| `/admin/analytics/courses` | Analytics | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/analytics/realtime` | Analytics | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/analytics/revenue` | Analytics | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/analytics/traffic` | Analytics | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/categories/[id]` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/categories/new` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/categories` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/cms` | Content | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/coupons/[id]` | Commerce | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/coupons/new` | Commerce | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/coupons` | Commerce | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/courses/[id]` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/courses/new` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/courses` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/customers/[id]` | Customers | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/customers` | Customers | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/instructor-sessions/[id]` | Instructors | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/instructor-sessions` | Instructors | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/instructors/[id]` | Instructors | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/instructors` | Instructors | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/integrations` | System | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/journal/[id]` | Content | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/journal/automation` | Content | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/journal/new` | Content | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/journal` | Content | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/orders/[id]` | Commerce | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/orders` | Commerce | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin` | Dashboard | MIGRATED | AdminPageContainer + shared header |
| `/admin/paths/[pathId]` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/paths/[pathId]/steps/[stepId]` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/paths/[pathId]/steps/new` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/paths/new` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/paths` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/payments` | Commerce | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/roles` | System | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/security` | System | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/seo/google` | Content | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/seo` | Content | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/settings` | System | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/settlements` | Commerce | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/spotplayer` | Video & Media | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/staff` | System | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/tickets/[id]` | Customers | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/tickets` | Customers | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/topics/[id]` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/topics/new` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/topics` | Education | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/transactions` | Commerce | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/vod-migration` | Video & Media | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/vod-ops/assets` | Video & Media | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/vod-ops/jobs` | Video & Media | SHELL_OK | Inherits shell; body uses existing control primitives |
| `/admin/vod-ops` | Video & Media | SHELL_OK | Inherits shell; body uses existing control primitives |

## Summary

- MIGRATED: 22
- SHELL_OK: 53
- EXCEPTION: 0
