# Wave 17 Checkpoint — Competitive Intelligence & Google Research

| Field | Value |
|-------|-------|
| **Worktree** | `/Users/dn/Desktop/htdev-ai-studio-wave-17` |
| **Branch** | `feat/dxcode-ai-studio-wave-17-competitive-intelligence` |
| **Baseline SHA** | `01b66c6b5feed3d903707bfa28b20b6d3185be4c` |
| **Isolated DB** | `zharfa_ai_studio_wave17_test` |
| **Evidence** | `.local/wave17-evidence.json` (gitignored) |
| **Push / deploy / Production migrate** | **Not performed** |
| **Wave 16 worktree** | Preserved at `/Users/dn/Desktop/htdev-ai-studio` |

## Decision

**GO** for Wave 17 local acceptance — with honest **BLOCKED** Google Ads Keyword Planner (missing developer token / customer IDs) and GSC live sync pending OAuth property linkage.

Wave 18 must not start until this checkpoint is explicitly approved.

---

## Implemented capabilities

1. **Competitor registry** — `AiStudioCompetitor` with seed of Mongard, 7Learn, SabzLearn, Nabegheha, CodeYad; CRUD upsert + enable; domain must stay on SSRF allowlist.
2. **Competitor research engine** — scan homepages + limited same-host links; persists `AiStudioResearchCapture` + `AiStudioCompetitorPage` with `OBSERVED` provenance; no content copying.
3. **Comparison dashboard** — DXCode vs competitors; traffic/rankings/backlinks explicitly `UNAVAILABLE`.
4. **Opportunity discovery + transparent scoring** — `AiStudioContentOpportunity` with score components; long-tail via Grok; volumes stay `UNAVAILABLE` without Google.
5. **Keyword source classification** — `AiStudioKeywordSource` enum (`GOOGLE_SEARCH_CONSOLE`, `GOOGLE_ADS`, `COMPETITOR_OBSERVED`, `AI_SUGGESTED`, …).
6. **Google workspace honesty** — status API for GSC / Ads / GA4; GSC Search Analytics sync implemented for when OAuth refresh + `GSC_SITE_URL` exist; Ads reports precise missing config.
7. **Admin UI (Disinab)** — `/admin/ai-studio/competitors`, `/opportunities`, `/google` + BFF proxies + nav entries.
8. **Boot fix** — `AiStudioModule` registers `IdentityModule` + `OwnerGuard` (Wave 16 DI defect).

---

## Gate evidence

| Gate | Result | Notes |
|------|--------|-------|
| 1 Migration tables | **PASS** | Competitor/Page/Opportunity/GoogleConnection present |
| 2 SSRF allowlist | **PASS** | Seed hosts allowed; localhost/evil blocked |
| 3 Real capture | **PASS** | Seeded 5 competitors; live capture from `sabzlearn.ir` (mongard timed out) |
| 4 Opportunity scoring | **PASS** | Transparent parts; confidence kept honest without volumes |
| 5 Google Ads Planner | **BLOCKED** | Missing `GOOGLE_ADS_DEVELOPER_TOKEN`, `GOOGLE_ADS_CUSTOMER_ID`, … |
| 6 GSC path honesty | **PASS** | Without OAuth refresh → sync correctly BLOCKED |

Additional verification:

| Check | Exit |
|-------|------|
| API typecheck | `0` |
| Web typecheck | `0` |
| Worker typecheck | `0` |
| Vitest scoring + SSRF | `0` (5 tests) |
| API / Worker / Web production build | `0` |
| Prisma migrate deploy on wave17 DB | `0` |

---

## Security

- Secrets not in git; `.local/` ignored.
- Research remains HTTPS + allowlist SSRF.
- Competitor HTML treated as untrusted observations in prompts.
- No fabricated GSC/Ads metrics.
- RBAC: research/review permissions on new endpoints; OwnerGuard on controller.

---

## Remaining risks / limitations

1. Google Ads Keyword Planner **BLOCKED** until developer token + customer IDs + OAuth are configured and verified.
2. GSC Search Analytics sync code path is real but unproven end-to-end without OAuth refresh + verified property in this disposable DB.
3. Some competitor hosts (e.g. mongard) may block/timeout the research bot — scanner continues with reachable allowlisted hosts.
4. GA4 sync deferred (Wave 23) — status reports BLOCKED/prep.
5. Opportunity discover requires live xAI for full LLM path (scoring unit tests are offline).

---

## Changed files (high level)

- Prisma schema + migration `20261125003000_ai_studio_wave17_competitive`
- `competitor-intelligence.service.ts`, `google-search-intelligence.service.ts`, `opportunity-scoring.ts(+spec)`
- Controller/DTO/module + BFF + admin pages/panels + nav
- Gate scripts `scripts/wave17-gates.mts`, `apps/api/scripts-wave17-gates.mts`
- This checkpoint

---

## Explicit non-actions

- No remote push
- No Production deploy/migrate
- No Wave 18
- No automatic publication
