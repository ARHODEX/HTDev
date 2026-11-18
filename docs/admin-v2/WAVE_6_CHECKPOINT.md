# Wave 6 Checkpoint — Premium Content, CMS, Automation & SEO

**Branch:** `feat/admin-v2-wave-6-content-seo`  
**Worktree:** `/Users/dn/Desktop/htdev-admin-v2-wave-6-content-seo`  
**Base:** `6ab4fd8` (Wave 5)

## Inventory (pre-change)

| Surface | Before | After |
| --- | --- | --- |
| `/admin/journal` | Flat table, no pagination | Premium directory + SSR pagination/search/filter/sort + explainable SEO flags |
| Article editor | Workspace tabs already present | Preserved; Wave 6 safety copy |
| `/admin/journal/automation` | KPI + runs table | Control center with real `runCounts`, confirm before run |
| `/admin/cms` | Functional forms | Premium workspace surfaces; forms unchanged |
| `/admin/seo` | KPI + audit table | Premium SEO ops center; honest Google status |
| `/admin/seo/google` | Honest NOT_CONFIGURED UI | Premium status UI; metrics stay null until real connect |

## Functional parity

- Article create/edit/publish/unpublish/delete preserved
- Public journal routes unchanged
- CMS home/footer/paths editors preserved
- Automation run/enqueue preserved (confirm added)
- Google OAuth contract unchanged (`metrics: null` when disconnected)
- No RBAC introduced

## Tests

- `apps/api/src/admin/content-seo.wave6.integration.spec.ts` (isolated DB only)
