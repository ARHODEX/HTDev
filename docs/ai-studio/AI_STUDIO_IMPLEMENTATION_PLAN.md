# DXCode AI Studio — Implementation Plan

**Branch:** `feat/dxcode-ai-studio`  
**Base:** `1b02cf4`  
**Rules:** isolated worktree only · no push · no Production migrate · no secret commits · feature flag `AI_STUDIO_V1`

---

## Phase map

| Phase | Goal | Exit criteria |
|-------|------|----------------|
| **0** | Audit | This plan + `AI_STUDIO_ARCHITECTURE_AUDIT.md` |
| **1** | Foundation | Grok key CRUD (encrypted), connection test, model list, usage counters, job table, Command Center + Settings UI, RBAC keys, flag |
| **2** | Research | Allowlisted competitor fetch, research captures, keyword opportunities with provenance, content memory against Article/Course |
| **3** | Article Studio | Brief → approve → generate → QA → `upsertArticle` DRAFT |
| **4** | Course Studio | Brief → architecture → approve → curriculum DRAFT via existing APIs |
| **5** | Review Studio | Versioned approval, preview, reject/regenerate, publish gate |
| **6** | Planner | Weekly 3-item calendar; never auto-publish |
| **7** | Performance & audit | GSC when connected; read-only SEO/security audit |

---

## Phase 1 detail (now)

### Schema (disposable DB only)

1. `IntegrationProvider.XAI`
2. `AiStudioJob`, `AiStudioUsageRecord`, `AiStudioAuditEvent`, `AiStudioApproval`
3. Migration `20261124220000_ai_studio_foundation`

### Backend

1. `GrokProvider` — OpenAI-compatible `https://api.x.ai/v1/chat/completions`
2. `IntegrationsService.resolveXaiKey()` + list/test XAI
3. `AiRouterService` — prefer XAI when Studio/default provider is xai; keep OpenAI for legacy paths
4. `AiStudioModule`:
   - `GET /admin/ai-studio/status`
   - `GET /admin/ai-studio/models`
   - `POST /admin/ai-studio/providers/xai/test`
   - `GET|PATCH /admin/ai-studio/settings` (task→model map, budgets)
   - `GET /admin/ai-studio/jobs`
   - `POST /admin/ai-studio/jobs/:id/cancel`
5. Queue `zharfa-ai-studio` (API Worker)
6. Permissions: `ai_studio.read|research|generate|review|publish|providers.manage|schedule.manage|audit.read`
7. Flag `AI_STUDIO_V1` — controllers return 404 when disabled

### Frontend

1. Nav entry + `ADMIN_PAGE_PERMISSIONS`
2. `/admin/ai-studio` Command Center (real status/KPIs)
3. `/admin/ai-studio/settings` provider + budgets
4. `/admin/ai-studio/history` jobs list
5. BFF proxies under `apps/web/app/api/admin/ai-studio/**`

### Tests

- Unit: GrokProvider (mocked fetch), cost calc, permission keys present
- Integration: upsert XAI secret redaction, connection test mock, flag off → 404
- Isolated Postgres only

### Schema diff report (before migrate)

| Change | Risk | Rollback |
|--------|------|----------|
| Enum value `XAI` | Additive | Safe if unused |
| New AiStudio* tables | Additive | Drop tables / revert migration on disposable DB |

---

## Phase 2–7 (summary)

See product brief §§5–12. Each phase lands behind the same feature flag; publish always requires human approval + existing publish permissions.

Competitor allowlist (initial):

- mongard.ir, 7learn.com, sabzlearn.ir, nabegheha.com, codeyad.com, dxcode.ir

Respect robots.txt, rate limits, public pages only.

---

## Deliverables checklist

- [x] `AI_STUDIO_ARCHITECTURE_AUDIT.md`
- [x] `AI_STUDIO_IMPLEMENTATION_PLAN.md`
- [ ] `AI_STUDIO_CHECKPOINT.md` (per phase)
- [ ] `AI_STUDIO_SECURITY_REPORT.md`
- [ ] `AI_STUDIO_TEST_REPORT.md`
- [ ] `AI_STUDIO_API_REFERENCE.md`
- [ ] `AI_STUDIO_MANUAL_QA.md`

---

## Rollback

1. Set `AI_STUDIO_V1=0` → routes 404 / UI hidden.
2. Clear `IntegrationCredential` row for `XAI` (or clearSecret).
3. On disposable DB only: migrate down / drop AiStudio tables.
