# DX VOD — Phase 8.4 Implementation Report

**Date:** 2026-11-17  
**Mode:** Development-only — playback quality & reliability  
**Prerequisites:** 8.1 Accepted; 8.2 / 8.3 Conditional Pass  
**Claim:** Evidence-based implementation report for independent adversarial audit — **not** self-certified PASS

---

## 1. Existing behavior (reconnaissance)

| Area | Pre-8.4 state |
|---|---|
| HLS attach | `attach-hls-player.ts` — native Safari HLS or hls.js MSE |
| ABR | hls.js default Auto (`currentLevel = -1`) with minimal config (`enableWorker`, `maxMaxBufferLength: 60`) |
| Quality UI | None |
| Recovery | Bounded fatal retries: 3 network (`startLoad`), 2 media (`recoverMediaError`) |
| Ladder | Worker `selectLadder`: 360p / 720p / 1080p when source height allows (`apps/worker/.../ladder.ts`) |
| Delivery | Secure same-origin BFF; variants `stream_N` |
| Session | Attach once per `sessionId`; renew does not re-init HLS |
| Progress | Phase 8.3 hooks unchanged by quality UI |
| Native HLS | Functional; no enforceable level API |

**Gap filled by 8.4:** tuned ABR, manual quality from **actual** manifest levels, diagnostics, auth-failure fail-closed (no retry), selector UI (MSE only).

---

## 2. Architecture

```
DxVodPlayer
  → attachHlsPlayer (MSE)
       · DX_HLS_ABR_CONFIG (conservative ABR)
       · MANIFEST_PARSED → mapHlsLevels (no fabricated rungs)
       · LEVEL_SWITCHED → diagnostics
       · ERROR → classify + bounded retry / auth stop
  → quality <select>: Auto | available labels only
  → native path: no quality controls (honest limitation)
```

No changes to Nest delivery, BFF media proxy, renew protocol, or transcoding.

---

## 3. ABR and manual quality semantics

- **Default:** Auto (`startLevel: -1`, `currentLevel = -1` after parse).
- **Manual:** user picks a discovered level index → `hls.currentLevel = index` until Auto or player reset (new session attach).
- **Override:** Manual temporarily disables ABR; Auto restores it.
- Does **not** touch session tokens, renew, or media authorization.

### ABR settings (`DX_HLS_ABR_CONFIG`)

| Setting | Value | Why |
|---|---|---|
| `capLevelToPlayerSize` | true | Avoid decoding above visible size |
| `abrEwmaDefaultEstimate` | 500 kbps | Conservative start |
| `abrBandWidthFactor` | 0.85 | Headroom vs estimate |
| `abrBandWidthUpFactor` | 0.7 | Slow upswitches → less oscillation |
| `maxBufferLength` / `maxMaxBufferLength` | 30 / 60 | Smooth VOD without huge buffer |
| `maxStarvationDelay` | 4s | Prefer continuity |

---

## 4. Available rendition detection

`mapHlsLevels` / `labelForLevel` read only `hls.levels` from `MANIFEST_PARSED`.  
Labels: 360p / 720p / 1080p bands when height matches; otherwise `{height}p` or kbps.  
**Never** injects a missing 1080p (or any) rung.

---

## 5. HLS recovery strategy

| Failure | Behavior |
|---|---|
| Non-fatal | Diagnostic update only |
| 401/403 (`auth`) | Immediate fatal UI — **no** `startLoad` retry |
| Fatal network | Up to `HLS_MAX_NETWORK_RETRIES` (3) then stop |
| Fatal media | Up to `HLS_MAX_MEDIA_RETRIES` (2) `recoverMediaError` |
| Other fatal | Stop with safe Persian message |

Messages distinguish manifest / playlist / segment / key / media where `details` allow.  
No insecure URL fallback. Session is **not** revoked on recoverable network errors.

---

## 6. Session renewal continuity

Unchanged Phase 8.1 path. Player still attaches once per `sessionId`; renew updates metadata without destroy/reattach → quality mode/level preserved across renew.

---

## 7. Native HLS limitations

- Playback remains via `video.src = masterUrl`.
- `qualityControlsAvailable: false`.
- UI shows: «پخش بومی HLS — انتخاب کیفیت دستی در این مرورگر در دسترس نیست.»
- Does not claim enforced manual quality.

---

## 8. Diagnostics and privacy

`DxPlayerDiag`: mode, selected/effective level, height, support, `lastFailure` enum.  
Chrome meta shows Auto/manual effective label and buffering failure hints.  
**Never logged:** session tokens, keys, Authorization, Redis, storage paths.

---

## 9. Files created / modified

### Created
- `apps/web/lib/vod/hls-quality.ts`
- `apps/web/lib/vod/hls-quality.spec.ts`
- `docs/security/DX_VOD_PHASE8_4_IMPLEMENTATION.md`

### Modified
- `apps/web/lib/vod/attach-hls-player.ts`
- `apps/web/lib/vod/player-support.spec.ts`
- `apps/web/components/dx-vod-player.tsx`
- `apps/web/app/globals.css`

---

## 10. Commands and exit codes

| Command | Exit |
|---|---|
| `apps/web` `pnpm typecheck` | **0** |
| `apps/web` `pnpm test` | **0** (12 files / **65** tests) |
| `apps/web` `pnpm lint` | **0** (pre-existing img warnings) |
| `apps/api` smoke (`progress` + session integration + playlist-rewrite) | **0** |

---

## 11. Test counts

- Web: **65** passed (was 58; +quality/ABR/auth-retry cases).
- API regression smoke: green.

---

## 12. Mock vs real / browser coverage

| Kind | Coverage |
|---|---|
| Unit (labeled hls.js / video stubs) | Level discovery, manual/Auto, native no controls, auth no-retry, bounded network retries, ABR config constants |
| Real Nest/BFF | Unchanged Phase 8.1–8.3 suites (smoke) |
| Real browser E2E | **Not executed** — do not claim Safari/Chrome device ABR verification |

---

## 13. Remaining limitations

1. No real-browser ABR/quality E2E in this phase.  
2. Native HLS cannot enforce manual quality (documented).  
3. Phase 8.3 residuals M-83-1 / M-83-3 / M-83-4 **not** reopened; still technical debt.  
4. Failure classification depends on hls.js `details` strings.  
5. Ladder still produced only by existing packager — 8.4 does not add renditions.

---

## 14. Production not touched

No Production deploy, Nginx, DNS, CDN, MinIO, DRM, or migration changes.

---

## 15. Phase 8.5 not started

Quality/reliability only. No analytics platform, no legacy migration, no storage redesign.

**Ready for one independent hostile acceptance audit.**
