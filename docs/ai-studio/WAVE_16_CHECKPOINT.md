# Wave 16 Checkpoint — DXCode AI Studio

| Field | Value |
|-------|-------|
| **Worktree** | `/Users/dn/Desktop/htdev-ai-studio` |
| **Branch** | `feat/dxcode-ai-studio` |
| **Git SHA (HEAD tip)** | `1b02cf4abee833224c50701fc14ffe36b7b304e8` |
| **Working tree** | Dirty (Wave 16 changes **not committed** — by design) |
| **Isolated DB** | `zharfa_ai_studio_test` only |
| **Evidence** | `.local/wave16-evidence.json` (gitignored) |
| **Executed** | 2026-11-24 |
| **Primary checkout** | Untouched |
| **Push / deploy / Production migrate** | **Not performed** |

## Gate summary

| Gate | Name | Status |
|------|------|--------|
| 1 | Prisma migration + DB integrity | **PASS** |
| 2 | Real Grok API connection + model discovery | **PASS** |
| 3 | Competitor research + keyword extraction | **PASS** |
| 4 | Full Article Draft workflow | **PASS** |
| 5 | Full Course Draft workflow | **PASS** |
| 6 | Human approval + content hash invalidation | **PASS** |
| 7 | RBAC / SSRF / prompt injection / secret redaction | **PASS** |
| 8 | Worker retry / cancellation / idempotency / recovery | **PASS** |
| 9 | API / Web / Worker typechecks | **PASS** |
| 10 | Production build | **PASS** |

**Overall: PASS (10/10)**

---

## Gate evidence

### Gate 1 — Prisma migration + DB integrity — PASS (27 ms)

- Migrated disposable DB `zharfa_ai_studio_test` with `20261124220000_ai_studio_foundation`.
- Tables present: `AiStudioApproval`, `AiStudioAuditEvent`, `AiStudioJob`, `AiStudioKeywordOpportunity`, `AiStudioPlanItem`, `AiStudioResearchCapture`, `AiStudioUsageRecord`.
- Missing tables: none.
- `IntegrationProvider.XAI` credential row available (`hasXai: true`).
- No shared/production database used.

### Gate 2 — Grok API + model discovery — PASS (1566 ms)

- Live `api.x.ai` listModels: **12** models.
- Sample IDs: `grok-4.20-0309-non-reasoning`, `grok-4.20-0309-reasoning`, `grok-4.20-multi-agent-0309`, `grok-4.3`, `grok-4.5`, `grok-4.6`, `grok-4.7`, `grok-imagine-image`.
- Ping model: `grok-4.20-0309-non-reasoning` → parsed `{ ok: true, wave: 16 }`.
- Timing: list **686 ms**, ping **880 ms**.
- Key masked in evidence as `••••ERoG` (never written to docs/git).

### Gate 3 — Competitor research + keywords — PASS (1744 ms)

- SSRF allow: `https://dxcode.ir/` OK; localhost blocked.
- Capture title: «از یادگیری کد تا درک مهندسی | DXCode»; headings: 6; fetch **316 ms**.
- Keyword primary: «آموزش Flutter»; long-tail count: **10**; keyword LLM **1419 ms**.

### Gate 4 — Full Article Draft workflow — PASS (26359 ms)

- Brief job `cmwv4ll680006p1l3otft8p4p` → approved (`contentVersionHash=20eb1d50…`, `canGenerate=true`).
- Generate job `cmwv4lqnb000gp1l3igva3c7j` → article `cmwv4m5cx000hp1l3yr8w30np`.
- `published=false`, `noIndex=true`, QA OK.
- Timing: brief **7087 ms**, generate **19077 ms**.
- Defect fixed mid-wave: jsonb hash instability → `stable-hash.ts` (deterministic stringify).
- Defect fixed mid-wave: reasoning model hang → pin `XAI_MODEL=grok-4.20-0309-non-reasoning` for gates.

### Gate 5 — Full Course Draft workflow — PASS (19341 ms)

- Brief job `cmwv4m5db000np1l3al1ba9vb` → course `cmwv4mk9e000sp1l3r7772574`.
- `publicationStatus=DRAFT`, `offerKind=COMING_SOON`, `priceToman=0`, `instructorName=null`.
- Modules: **8**, lessons: **25**.
- Timing: brief **4457 ms**, architecture **14873 ms**.
- No real publishing.

### Gate 6 — Human approval + hash invalidation — PASS (82 ms)

- After edit of generated article content: `publishBlockedAfterEdit=true`.
- Article remained unpublished (`stillUnpublished=true`).
- Hash gate invalidated prior approval as designed.

### Gate 7 — RBAC / SSRF / injection / redaction — PASS (333 ms)

- RBAC: all `ai_studio.*` permission keys present (`missingPerms: []`); publish is owner-only (`publishOwnerOnly: true`).
- SSRF matrix (expect/got):

  | URL | Allowed |
  |-----|---------|
  | `https://dxcode.ir/` | true |
  | `http://dxcode.ir/` | false |
  | `https://127.0.0.1/` | false |
  | `https://localhost/` | false |
  | `https://evil.example/` | false |
  | `https://user:pass@dxcode.ir/` | false |
  | `https://169.254.169.254/` | false |

- Secret redaction OK; prompt-injection payload treated as untrusted content (`injectionSafe: true`).

### Gate 8 — Worker retry / cancel / idempotency / recovery — PASS (1438 ms)

- Idempotent enqueue: true.
- Cancellation: true.
- Retry recovered: true.
- Processed count after recovery path: **2**.
- Queue: BullMQ `zharfa-ai-studio` on isolated Redis DB index (not production).

### Gate 9 — Typechecks — PASS

Re-verified after Wave 16 UI/API type fixes:

```
API_TC=0    (tsc -p tsconfig.json --noEmit @zharfa/api)
WORKER_TC=0 (tsc -p tsconfig.json --noEmit @zharfa/worker)
WEB_TC=0    (tsc -p tsconfig.json --noEmit @zharfa/web)
```

Defects fixed for typecheck:
- Queue cancel typing; planner `createdIds`.
- Admin `Notice` / `Field` / `AdminStatusIndicator` tone props.
- BFF import path depth.
- Controller explicit return types.

### Gate 10 — Production build — PASS

| Package | Result | Artifact |
|---------|--------|----------|
| `@zharfa/api` | PASS (`nest build`) | `apps/api/dist/main.js` |
| `@zharfa/worker` | PASS (`tsc`) | `apps/worker/dist/main.js` |
| `@zharfa/web` | PASS (`next build`, `NODE_ENV=production`) | `apps/web/.next/BUILD_ID=8gJwTicU63oCxVTTS_dI3` |

- Web: compiled successfully in **14.1 s**; `WEB_EXIT=0`.
- AI Studio admin routes included in build output (`/admin/ai-studio/*`, `/api/admin/ai-studio/*`).
- Note: first web build attempt failed under non-production `NODE_ENV` (Html/404); rerun with `NODE_ENV=production` succeeded. Gate counted on production mode.

---

## Unit tests (affected)

```
pnpm exec vitest run src/ai-studio src/ai/grok.provider.spec.ts
Test Files  5 passed (5)
Tests       10 passed (10)
Duration    665ms
```

Files: `stable-hash.spec.ts`, `ai-studio-cost.spec.ts`, `ssrf-guard.spec.ts`, `article-studio.service.spec.ts`, `grok.provider.spec.ts`.

Full API suite has unrelated pre-existing failures (system-config SMS env lock, vod telemetry) — out of Wave 16 scope; not regressions from AI Studio.

---

## Performance results

| Path | ms |
|------|----|
| G1 migrate integrity check | 27 |
| G2 model list | 686 |
| G2 ping | 880 |
| G3 research fetch | 316 |
| G3 keyword extract | 1419 |
| G4 article brief | 7087 |
| G4 article generate | 19077 |
| G5 course brief | 4457 |
| G5 course architecture | 14873 |
| G6 hash invalidation | 82 |
| G7 security suite | 333 |
| G8 worker behaviors | 1438 |
| Gates 1–8 wall total | **~50.9 s** |
| Web production compile | **14.1 s** |
| AI Studio unit tests | **0.67 s** |

---

## Security findings

### Verified controls

- Feature flag fail-closed: `AI_STUDIO_V1`.
- RBAC `ai_studio.*`; publish gated `ownerGrantOnly`.
- xAI key via encrypted `IntegrationCredential`; API/UI mask secrets.
- Provider error sanitization (strip bearer / key fragments).
- Research SSRF: https-only, allowlist hosts, block IP literals / credentials / metadata IP.
- Competitor HTML treated untrusted in prompts.
- No auto-publish from planner; articles publish only after hash-matched approval.
- Course drafts: `COMING_SOON`, price 0, no invented instructor.
- Secrets live only under `.local/` (gitignored); not in checkpoint or git.

### Residual / follow-ups

1. Rotate any xAI key that was pasted in chat history.
2. Prompt-injection defenses are instructional + schema-ish; harden output validation further.
3. Course publish still via manual courses admin (not Review Studio).
4. Do not run `20261124220000_ai_studio_foundation` on Production without explicit approval.
5. Prefer dedicated worker processes for long generations under load (request-scoped timeouts remain a risk).

---

## Changed files (uncommitted)

### Modified (tracked)

- `.env.example`
- `.gitignore`
- `apps/api/src/admin-rbac/permission-catalog.ts`
- `apps/api/src/ai/ai-router.service.ts`
- `apps/api/src/app.module.ts`
- `apps/api/src/integrations/integrations.controller.ts`
- `apps/api/src/integrations/integrations.service.ts`
- `apps/web/app/admin/integrations/content.tsx`
- `apps/web/components/admin/admin-nav.ts`
- `apps/web/lib/admin-rbac.ts`
- `apps/web/lib/admin.ts`
- `packages/database/prisma/schema.prisma`

### Added (untracked) — highlights

- `apps/api/src/ai-studio/**` (services, queue, SSRF, stable-hash, specs)
- `apps/api/src/ai/grok.provider.ts` + `grok.provider.spec.ts`
- `apps/api/scripts-wave16-gates.mts`, `scripts/wave16-gates.mts`
- `apps/web/app/admin/ai-studio/**`
- `apps/web/app/api/admin/ai-studio/**`
- `apps/web/components/admin/ai-studio/**`
- `packages/database/prisma/migrations/20261124220000_ai_studio_foundation/migration.sql`
- `docs/ai-studio/*` (audit, plan, API, security, test, manual QA, this checkpoint)

~83 paths touched relative to `1b02cf4` (see `git status` / `git ls-files --others`).

---

## Isolation confirmations

| Constraint | Result |
|------------|--------|
| Never touch primary checkout | Observed |
| Never use shared/production DB | Only `zharfa_ai_studio_test` |
| Never expose API keys / session secrets in git/docs | Keys masked; `.local/` ignored |
| No real publishing | Articles unpublished / noIndex; courses DRAFT |
| No push / deploy / commit | None performed |

---

## Remaining risks

1. **Uncommitted branch** — Wave 16 work exists only in the worktree until explicitly authorized to commit.
2. **Key rotation** — chat-exposed xAI material should be rotated before any shared environment.
3. **Production migration** — foundation migration must stay off Production until approved.
4. **Course Review publish** — not wired; draft-only path is intentional for v1.
5. **GSC/Ads volumes** — still UNAVAILABLE stubs; do not treat keyword volumes as live.
6. **Long-running Grok** — reasoning models can hang gates; non-reasoning pin required for CI-like runners.
7. **Unrelated API test failures** — system-config / vod specs fail under env with SMS key locked; unrelated to AI Studio but noise for full-suite CI.

---

## Authorization hold

**No commit, push, or deploy until explicitly authorized.**
