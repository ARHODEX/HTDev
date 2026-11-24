# DXCode AI Studio — API Reference

Base: Nest `@Controller("admin/ai-studio")`  
Feature flag: `AI_STUDIO_V1=1` (otherwise **404**)  
Auth: `OwnerGuard` + `@RequireAdminPermissions(...)`

| Method | Path | Permission | Notes |
|--------|------|------------|-------|
| GET | `/status` | `ai_studio.read` | Provider + usage ESTIMATED |
| GET/PATCH | `/settings` | read / `providers.manage` | Model + budgets |
| GET | `/models` | `ai_studio.read` | Live xAI `/models` |
| POST | `/providers/xai/test` | `providers.manage` | Real connection test |
| GET | `/jobs` | `ai_studio.read` | Job history |
| POST | `/jobs/:id/cancel` | `generate` | Cancel queued/running |
| GET | `/research/allowlist` | `research` | Host allowlist |
| POST | `/research/run` | `research` | OBSERVED captures |
| POST | `/keywords/suggest` | `research` | AI_SUGGESTED + content memory |
| POST | `/articles/brief` | `generate` | Outline only |
| POST | `/articles/brief/:jobId/decide` | `review` | APPROVED/REJECTED |
| POST | `/articles/brief/:jobId/generate` | `generate` | Draft article + QA |
| GET | `/articles/jobs/:jobId` | `read` | Job detail |
| POST | `/courses/brief` | `generate` | Course brief |
| POST | `/courses/brief/:jobId/decide` | `review` | Approve brief |
| POST | `/courses/brief/:jobId/architecture` | `generate` | Draft course+curriculum |
| GET | `/review/pending` | `review` | Waiting approval queue |
| GET | `/review/:jobId` | `review` | Preview |
| POST | `/review/:jobId/publish-article` | `publish` | Version-hash gated |
| POST | `/review/:jobId/reject` | `review` | Reject |
| GET | `/planner/week` | `schedule.manage` | Calendar |
| POST | `/planner/week/generate` | `schedule.manage` | Up to 3 ideas |
| POST | `/planner/items/:id/status` | `schedule.manage` | No PUBLISHED jump |
| POST | `/audit/run` | `audit.read` | Read-only public audit |

Web BFF mirrors under `/api/admin/ai-studio/**`.

XAI credentials also via existing `POST /admin/integrations` with `provider: "XAI"`.
