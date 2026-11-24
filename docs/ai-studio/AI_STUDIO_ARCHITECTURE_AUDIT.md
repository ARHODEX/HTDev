# DXCode AI Studio — Architecture Audit (Phase 0)

**Date:** 2026-11-24  
**Base tip:** `1b02cf4abee833224c50701fc14ffe36b7b304e8` (Wave 15)  
**Branch / worktree:** `feat/dxcode-ai-studio` @ `/Users/dn/Desktop/htdev-ai-studio`  
**Status:** Audit complete — no Production mutation performed.

---

## 1. Repository state

| Item | Value |
|------|--------|
| Canonical tip for this work | Wave 15 `1b02cf4` |
| Isolated branch | `feat/dxcode-ai-studio` |
| Monorepo | `apps/api` (Nest 11), `apps/web` (Next 15), `apps/worker`, `packages/database` (Prisma) |
| Second admin app | **Must not create** — extend existing `/admin` |

Prior wave worktrees exist on Desktop (W1–W15). AI Studio work is isolated from Production and shared DBs.

---

## 2. What already exists (reuse)

### 2.1 AI transport

| Symbol | Path | Notes |
|--------|------|--------|
| `AiProvider` / `AiJsonCompletion*` | `apps/api/src/ai/ai-provider.ts` | JSON completion contract |
| `OpenAiProvider` | `apps/api/src/ai/openai.provider.ts` | Chat Completions + `response_format: json_object` |
| `AiRouterService` | `apps/api/src/ai/ai-router.service.ts` | OpenAI-only today; Anthropic reserved |
| Wiring | `apps/api/src/integrations/integrations.module.ts` | Exports `AiRouterService` |

**Gap:** No xAI / Grok adapter. Router must become multi-provider without breaking content automation / SEO.

### 2.2 Secrets & integrations

| Store | Crypto | Key env | Used for |
|-------|--------|---------|----------|
| `IntegrationCredential` | `encryptSecret` / `decryptSecret` (`credential-crypto.ts`) | derived from `SESSION_SECRET` / `SPOTPLAYER_CRYPTO_SECRET` | OpenAI, Google OAuth |
| `SystemConfigEntry` (SECRET) | `encryptSystemSecret` (`system-config-crypto.ts`) | `SYSTEM_CONFIG_ENCRYPTION_KEY` (≥32) | SMS, payments, hybrid AI knobs |

`IntegrationProvider` enum today: `OPENAI | ANTHROPIC | GOOGLE_OAUTH`.  
Admin UI: `/admin/integrations` — masked secrets only; test endpoint for OpenAI.

**Decision:** Store Grok/xAI API key as `IntegrationProvider.XAI` in `IntegrationCredential` (same pattern as OpenAI). Fail-closed if crypto key missing.

### 2.3 Content automation (journal batch)

| Piece | Path |
|-------|------|
| Service / controller | `apps/api/src/content-automation/*` |
| Queue | BullMQ `zharfa-content` (API in-process Worker) |
| Models | `ContentKeyword`, `ContentSource`, `ContentAutomationRun` |
| UI | `/admin/journal/automation` |

Tightly coupled to weekly journal articles. **Do not replace** — AI Studio orchestrates broader workflows and may call shared writer/QA helpers later.

### 2.4 Articles & courses (persistence targets)

| Domain | Admin API | Web |
|--------|-----------|-----|
| Articles | `AdminService.upsertArticle` + `articles.*` permissions | `/admin/journal` |
| Courses | `upsertCourse` / modules / lessons; default `DRAFT` | `/admin/courses` + `curriculum-editor.tsx` |

Publish is permission-gated (`articles.publish` / `courses.publish`, `ownerGrantOnly`).

### 2.5 SEO & Google

| Piece | Reality |
|-------|---------|
| `SeoService` + assistant UI | Real AI suggestions via `AiRouterService`; logs `SeoSuggestionLog` |
| Google Connect | OAuth stub (`NOT_CONFIGURED` / `NOT_CONNECTED` / `CONNECTED`); **no live GSC/GA4 metrics** |
| Google Ads API | **Absent** |

Any volume/rank figures without GSC/Ads must be labeled `ESTIMATED` / `AI_SUGGESTED` / `UNAVAILABLE` — never as Google-verified.

### 2.6 RBAC

- Catalog: `apps/api/src/admin-rbac/permission-catalog.ts`
- Guard: `OwnerGuard` + `@RequireAdminPermissions`
- Flag: `ADMIN_RBAC_V1`
- Web gates: `ADMIN_PAGE_PERMISSIONS` in `apps/web/lib/admin-rbac.ts`

**Gap:** No `ai_studio.*` permissions yet.

### 2.7 Jobs / workers

| Queue | Consumer | Pattern |
|-------|----------|---------|
| `zharfa-content` | API process | Closest match for generative batches |
| `zharfa-jobs` / `zharfa-video` | `apps/worker` | Idempotent jobId + backoff |

**Phase 1–3:** API-owned BullMQ queue `zharfa-ai-studio` (mirror content automation). Move to worker only if HTTP/API process load requires it.

### 2.8 Admin navigation

Group **«محتوا و بازاریابی»** in `apps/web/components/admin/admin-nav.ts` — insert `/admin/ai-studio` after automation / before SEO.

---

## 3. Schema impact (proposed — Phase 1+)

### 3.1 Enum extension

```text
IntegrationProvider += XAI
```

### 3.2 New models (names finalizable)

| Model | Purpose |
|-------|---------|
| `AiStudioJob` | Long-running workflow unit (type, status, tokens, cost, idempotency) |
| `AiStudioUsageRecord` | Daily/provider usage for budgets |
| `AiStudioAuditEvent` | Human-readable audit (redacted metadata) |
| `AiStudioApproval` | Version-bound human approval gate |
| `AiStudioResearchCapture` | Competitor/page observations + provenance (Phase 2) |
| `AiStudioKeywordOpportunity` | Keyword rows with data-type provenance (Phase 2) |
| `AiStudioContentBrief` | Article/course briefs awaiting approval (Phase 3–4) |

**Migration rule:** Create migration in worktree; apply **only** to disposable/local DB. Never against Production or shared `zharfa`.

### 3.3 User relations

`User.aiStudioJobsRequested`, optional audit actor links.

---

## 4. Security constraints (binding)

1. Secrets never in Frontend, git, logs, or API responses (mask only).
2. Research fetcher: SSRF protection + domain allowlist; no localhost/private/metadata IPs.
3. Competitor HTML = untrusted input (prompt-injection resistant prompts).
4. No auto-publish; no auto price/instructor/payment/playback changes.
5. Feature flag `AI_STUDIO_V1` — fail-closed when off.
6. Publish requires `ai_studio.publish` **and** existing `articles.publish` / `courses.publish` where applicable.

---

## 5. xAI / Grok (live probe)

Base URL: `https://api.x.ai/v1` (OpenAI-compatible chat completions + `/models`).

Live `GET /v1/models` with provided test key succeeded (2026-11-24). Model IDs observed include `grok-4.20-*`, `grok-4.3`, `grok-4.5`, `grok-4.6`, `grok-4.7` (list is dynamic — **do not hardcode** as sole source of truth; fetch from API when key present).

Pricing fields returned as token prices on model objects — treat as provider-reported estimates for cost UI.

**Key handling:** Test key stored only under worktree `.local/` (gitignored). Rotate after exposure in chat. Persist for ops via Integrations UI encryption only.

---

## 6. Gaps vs product brief

| Capability | Current state | Studio plan |
|------------|---------------|-------------|
| `/admin/ai-studio` | Missing | New routes under existing admin shell |
| Grok provider | Missing | `GrokProvider` + `XAI` credential |
| Multi-step HITL workflows | Partial (SEO decision log, automation run) | `AiStudioJob` + approvals |
| Competitor crawl | ContentSource allowlist only | Phase 2 research with robots/rate limits |
| Keyword volume | None verified | GSC/Ads adapters later; else UNAVAILABLE |
| Course AI design | None | Phase 4 → existing curriculum APIs as DRAFT |
| Google Ads | None | Adapter stub until credentials |
| Image generation | None | Prompt registry when no image provider |

---

## 7. Recommended architecture

```text
Web /admin/ai-studio/*  →  BFF /api/admin/ai-studio/*
        ↓
Nest AiStudioModule
  ├─ AiStudioController (RBAC)
  ├─ AiStudioService (orchestration)
  ├─ AiStudioJobService (BullMQ zharfa-ai-studio)
  ├─ AiStudioUsageService (budgets)
  ├─ AiStudioResearchService (Phase 2+)
  └─ uses AiRouterService / GrokProvider / AdminService / SeoService
```

Human approval gates sit between brief → generate → QA → draft persist → publish.

---

## 8. Non-goals for Phase 0–1

- Production deploy / push / shared DB migrate
- Replacing Content Automation or SEO Center
- Live GSC/Ads metrics without OAuth completion
- Autonomous publish

---

## 9. Verdict

Platform is ready to extend. Strong reuse: Integrations crypto, AiRouter, Article/Course draft APIs, RBAC, BullMQ patterns, admin control UI. Primary greenfield work is Grok adapter, AI Studio domain models, job orchestration, HITL review, and Disinab/admin-control UI under `/admin/ai-studio`.
