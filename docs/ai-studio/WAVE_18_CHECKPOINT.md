# Wave 18 Checkpoint — Advanced SEO Intelligence & Microlearning Strategy

| Field | Value |
|-------|-------|
| **Worktree** | `/Users/dn/Desktop/htdev-ai-studio-wave-18-seo-intelligence` |
| **Branch** | `feat/dxcode-ai-studio-wave-18-seo-intelligence` |
| **Baseline SHA** | `ab35dfd588c3c67850df2ec8853fdfebb85a3d58` (Wave 17 GO) |
| **Final commit SHA** | `40b5205e7a307538c7bc24f8a128ba79eaceb614` (implementation); docs tip is branch HEAD |
| **Isolated DB** | `zharfa_ai_studio_wave18_test` |
| **Evidence** | `.local/wave18-evidence.json` (gitignored) |
| **Push / deploy / Production migrate** | **Not performed** |
| **Wave 16 / 17 worktrees** | Untouched |

## Decision

**GO** for Wave 18 local acceptance — with honest **BLOCKED** Google Ads Keyword Planner (missing developer token / customer IDs) and GSC live sync still pending OAuth property linkage (unchanged from Wave 17 honesty model). GA4 remains deferred.

---

## Implemented modules

| Module | Capability |
|--------|------------|
| **A** Keyword Intelligence | Normalize, dedupe, intent, long-tail, clustering, provenance (`SITE_OBSERVED` added), article/course mapping |
| **B** Cannibalization | Duplicate keyword + intent overlap findings; advisory only |
| **C** Content Gap | DXCode vs competitor observations; microlearning gap kinds; no fabricated traffic/rankings |
| **D** Topic Authority Map | Flutter/Python/Security/Networking blueprint; **internal** coverage score (not Google DA) |
| **E** Heading Intelligence | Original H1/H2/H3 plans from competitor outline depth; injection-resistant |
| **F** Internal Linking | Orphans, weak outbound, article↔course, broken internals; advisory |
| **G** Technical SEO Audit | Same-origin dxcode.ir only; SSRF guard; wave18-v1 rules + score + history |
| **H** Long-tail prioritization | Explainable score parts; volume explicitly UNAVAILABLE without Google |
| **I** Microlearning strategy | Dynamic top-3 weekly proposals; HITL decide + version-hash invalidation; never auto-publish |

---

## API routes (Nest `/admin/ai-studio`)

- `GET /seo-intelligence`
- `POST /keywords/ingest` · `GET /keywords` · `GET /clusters`
- `POST /cannibalization/scan` · `GET /cannibalization`
- `POST /content-gaps/scan` · `GET /content-gaps`
- `POST /topic-map/build` · `GET /topic-map`
- `POST /heading-intel/run` · `GET /heading-intel`
- `POST /internal-links/scan` · `GET /internal-links`
- `POST /technical-audit/run` · `GET /technical-audit`
- `POST /strategy/week/generate` · `GET /strategy/week` · `POST /strategy/:id/decide`

## UI routes (Disinab admin)

- `/admin/ai-studio/seo-intelligence`
- `/admin/ai-studio/keywords`
- `/admin/ai-studio/clusters`
- `/admin/ai-studio/cannibalization`
- `/admin/ai-studio/content-gaps`
- `/admin/ai-studio/topic-map`
- `/admin/ai-studio/internal-links`
- `/admin/ai-studio/technical-audit`
- `/admin/ai-studio/strategy`

## Database changes

Additive migration `20261125020000_ai_studio_wave18_seo`:

- Enums: `AiStudioSearchIntent`, `AiStudioTopicTier`, `AiStudioFindingSeverity`, `AiStudioSeoFindingStatus`, `AiStudioStrategyProposalStatus`
- `AiStudioKeywordSource.SITE_OBSERVED`
- Job types: `KEYWORD_CLUSTER`, `CANNIBALIZATION_SCAN`, `CONTENT_GAP_SCAN`, `TOPIC_AUTHORITY_BUILD`, `INTERNAL_LINK_SCAN`, `TECHNICAL_SEO_AUDIT`, `STRATEGY_WEEK`, `HEADING_INTEL`
- Tables: Keyword, Cluster, ClusterMember, KeywordMapping, CannibalizationFinding, ContentGap, TopicNode, InternalLinkRec, TechnicalAuditRun/Finding, HeadingSuggestion, StrategyProposal

## Gate evidence

| Gate | Result |
|------|--------|
| 1 Migration tables | **PASS** |
| 2 Keyword normalize/provenance | **PASS** |
| 3 Cannibalization | **PASS** |
| 4 Content gap (no fabricated metrics) | **PASS** |
| 5 Topic authority internal score | **PASS** |
| 6 Internal linking + URL validation | **PASS** |
| 7 Technical SEO SSRF + scoring | **PASS** |
| 8 Heading intel / prompt-injection resistance | **PASS** |
| 9 Long-tail + weekly strategy volume honesty | **PASS** |
| 10 Approval hash invalidation | **PASS** |
| 11 SSRF research allowlist | **PASS** |
| 12 Google Ads honesty | **BLOCKED** (expected) |

Vitest (SEO engines + W16/W17 regression units): **26/26 PASS** (exit 0).

| Check | Exit |
|-------|------|
| Prisma migrate deploy (wave18 DB) | `0` |
| API typecheck | `0` |
| Web typecheck | `0` |
| Worker typecheck | `0` |
| API production build | `0` |
| Worker production build | `0` |
| Web production build (`NODE_ENV=production`) | `0` |

## Security assessment

- Technical audit restricted to `dxcode.ir` / `www.dxcode.ir` (SSRF).
- Research allowlist unchanged; competitor HTML treated as untrusted.
- Heading plans are original; injection-like competitor text does not become system instructions or copied H2s.
- Strategy approval requires `contentVersionHash`; mismatch rejects.
- No automatic publish/merge/redirect/delete.
- Secrets not committed; `.local/` gitignored.
- RBAC: research / audit.read / schedule.manage / review on respective endpoints; OwnerGuard retained.

## Google integration status

| Product | Status |
|---------|--------|
| GSC | Path exists; live sync **unproven** without OAuth refresh + verified property |
| Ads Keyword Planner | **BLOCKED** — missing developer token / customer IDs |
| GA4 | **BLOCKED / deferred** — not pretended connected |

## Performance observations

- Keyword clustering and topic map are deterministic in-process (no LLM required for core scans).
- Technical audit samples home + robots + sitemap + up to 5 recent articles with 10s timeouts.
- Strategy generation prefers existing open gaps; seeds fallback domains if empty.

## Remaining limitations

1. Google Ads / GSC verified metrics still unavailable without credentials — volumes stay `UNAVAILABLE`.
2. Competitor heading intel depends on prior Wave 17 scans having `ok` pages.
3. Internal link broken detection uses catalog URLs, not live HTTP HEAD of every href.
4. Opportunity scoring remains heuristic/explainable — never invents CPC/KD/volume.

## Rollback

1. Do not deploy this branch.
2. Drop disposable DB `zharfa_ai_studio_wave18_test` if desired.
3. Remove worktree: `git worktree remove /Users/dn/Desktop/htdev-ai-studio-wave-18-seo-intelligence` after switching away.
4. Baseline remains Wave 17 `ab35dfd` on its own worktree.

## Explicit non-actions

- No remote push
- No Production deploy/migrate
- No Wave 16/17 worktree modifications
- No automatic publication

