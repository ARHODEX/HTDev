# DXCode AI Studio — Checkpoint (final in-branch)

**Branch:** `feat/dxcode-ai-studio`  
**Base:** `1b02cf4`  
**Worktree:** `/Users/dn/Desktop/htdev-ai-studio`  
**Updated:** 2026-11-24

## What is real

| Area | Status |
|------|--------|
| Phase 0 docs | Done |
| Phase 1 Foundation (Grok, jobs, settings, flag, RBAC) | Done |
| Phase 2 Research (SSRF, captures, keywords) | Done |
| Phase 3 Article Studio HITL → Draft | Done |
| Phase 4 Course Studio → Draft curriculum | Done |
| Phase 5 Review Studio publish gate (articles) | Done |
| Phase 6 Weekly planner (3 ideas, no auto-publish) | Done |
| Phase 7 Read-only technical audit | Done (basic public checks) |
| Unit tests | 9/9 pass |
| Feature flag | `AI_STUDIO_V1` |
| Push / Production migrate | **Not done** (by design) |

## UI routes

- `/admin/ai-studio`
- `/admin/ai-studio/settings`
- `/admin/ai-studio/history`
- `/admin/ai-studio/research`
- `/admin/ai-studio/articles`
- `/admin/ai-studio/courses`
- `/admin/ai-studio/review`
- `/admin/ai-studio/planner`
- `/admin/ai-studio/audit`

## Honest gaps

- Async BullMQ worker for long generations
- Live GSC/Ads volumes
- Full Nest/HTTP integration suite + disposable migrate in CI
- Course publish via Review (courses stay DRAFT for manual publish)
- Image generation provider (prompt-only status today)
