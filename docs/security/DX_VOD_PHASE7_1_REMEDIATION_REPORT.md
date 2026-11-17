# DX VOD — Phase 7.1 / 7.2 Remediation Report

**Date:** 2026-11-16  
**Status:** Remediation implemented (Dev). **Phase 7 still awaiting independent re-audit (7.3) before acceptance.**  
**Authorized scope:** H1, H2, M1, M3 only.  
**Explicitly deferred:** M2 (streaming), M4/M5/M6 (Production hardening).  
**Out of scope honored:** No Production migrate/deploy/DNS/Nginx apply; no SpotPlayer/Player/Phase 8; no lesson migration.

---

## Summary

| Finding | Action |
|---------|--------|
| **H1** | Channel-aware media URL prefix for student and review; full playlist/segment URL assertions |
| **H2** | Removed public `GET /vod/internal/delivery-auth`, `authorizeForNginx`, and related wiring |
| **M1** | Playlist rewrite rejects URI-bearing / `://` comment tags |
| **M3** | Added Nest+supertest HTTP layer tests for controllers, headers, binary key, missing auth, 404 internal |

---

## H1 — Channel-aware rewriting

**Change:** `VodDeliveryService.mediaBaseForPlaylist` now takes `channel` and uses:

- student → `/vod/delivery/sessions/{id}/media…`
- review → `/vod/delivery/review/sessions/{id}/media…`

`keyUrlForSession` already branched; both now consistent.

**Tests:** Integration asserts full master + variant media and key URLs for **both** channels; student URLs must not appear in review playlists.

---

## H2 — Remove public internal delivery-auth

**Removed:**

- `VodInternalDeliveryAuthController`
- `VodDeliveryService.authorizeForNginx`
- Module registration
- Integration coverage of the old secret probe (replaced with “helper removed” assertion)
- HTTP test expects `GET /vod/internal/delivery-auth` → **404**

**Docs:** `deploy/nginx/snippets/dx-vod-delivery.PROPOSAL.conf` updated: do not re-add auth on public API port; future offload needs a dedicated internal listener.

Dev delivery remains Nest-streamed on `/vod/delivery/sessions|review/...`.

---

## M1 — URI-bearing HLS tags

`rewriteHlsPlaylist` rejects any non-`EXT-X-KEY` comment line containing `URI=` or `://`. Safe tags (`EXTM3U`, `EXTINF`, version/targetduration/endlist) still pass. Unit tests cover poison tags and safe tags.

---

## M3 — HTTP-level tests

New file: `apps/api/src/vod/delivery/vod-delivery.http.spec.ts`

Covers:

- Missing `X-Vod-Session-Token` → 401  
- Missing user session → 401  
- Playlist `Cache-Control: no-store` + body  
- Raw 16-byte key body (not JSON) + no-store  
- Review route passes `channel: "review"`  
- Internal auth route absent (404)

DevDeps added: `@nestjs/testing`, `supertest`, `@types/supertest`.

---

## Test results

```bash
cd apps/api && pnpm exec vitest run src/vod/delivery
# Test Files  6 passed (6)
# Tests       36 passed (36)
```

Typecheck: `tsc -p tsconfig.json --noEmit` clean.

---

## Deferred (unchanged)

| ID | Topic | When |
|----|--------|------|
| M2 | Stream segments / size limits | Before Production player traffic (separate design) |
| M4 | Stricter per-session key rate limits | Before Production |
| M5 | `Vary` + CDN policy | Before Production |
| M6 | Key-file vs wrappedKey integrity | Before Production |

---

## Next gate

1. **Phase 7.3** — Independent re-audit focusing on H1/H2 closure and regression.  
2. **Phase 7 Acceptance** — only after re-audit PASS and Medium disposition.  
3. **Phase 8 Player** — separate OWNER authorization only.

**STOP** — Player / Phase 8 not started.
