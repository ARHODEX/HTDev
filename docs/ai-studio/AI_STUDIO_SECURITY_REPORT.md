# DXCode AI Studio — Security Report

**Branch:** `feat/dxcode-ai-studio`  
**Date:** 2026-11-24

## Controls implemented

| Control | Status |
|---------|--------|
| Feature flag fail-closed (`AI_STUDIO_V1`) | Yes |
| RBAC permission keys (`ai_studio.*`) | Yes |
| Publish separated from generate/review | Yes (`ai_studio.publish` ownerGrantOnly) |
| API key encryption via `IntegrationCredential` + `encryptSecret` | Yes |
| Masked secrets in API/UI | Yes |
| Provider error sanitization (strip `xai-…` / Bearer) | Yes |
| Research SSRF allowlist + https-only + no IP literals | Yes |
| Competitor HTML treated untrusted in prompts | Yes (prompt instructions) |
| No auto-publish from planner/automation | Yes |
| Article publish version-hash gate | Yes |
| Course drafts never invent instructor/price | Yes (`COMING_SOON`, price 0) |
| Read-only audit (no exploits) | Yes |
| Secrets not in git (`.local/` ignored) | Yes |

## Residual risks / follow-ups

1. Long AI calls are request-scoped (timeouts / worker split needed).
2. Course publish not wired through Review (manual courses admin).
3. GSC/Ads connectors still stubbed — volumes must remain UNAVAILABLE.
4. Rotate any xAI key exposed in chat.
5. Migration must not run on Production without explicit approval.
6. Prompt-injection defenses are instructional; add stronger output schema validation over time.

## Explicit non-actions

- No Production deploy/push from this branch in-session.
- No shared DB migration executed.
- No offensive security testing.
