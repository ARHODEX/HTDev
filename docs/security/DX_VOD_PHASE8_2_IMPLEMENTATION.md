# DX VOD — Phase 8.2 Implementation Report

**Date:** 2026-11-17  
**Mode:** Development-only implementation (secure HLS player + same-origin BFF media)  
**Prerequisite:** Phase 8.1 ACCEPTED for Development  
**Claim:** Evidence-based implementation report for independent adversarial audit — **not** self-certified PASS / acceptance

---

## 1. Architecture and request flow

```
Browser (DxVodPlayer / hls.js or native HLS)
  │  cookies only (app session) — never X-Vod-Session-Token / never query tokens
  ▼
Next BFF
  POST /api/vod/playback-sessions          → Nest create + Redis seal (Phase 8.1)
  POST /api/vod/playback-sessions/:id/renew → two-phase prepare/commit (Phase 8.1)
  POST /api/vod/playback-sessions/:id/revoke
  GET  /api/vod/delivery[/review]/sessions/:id/media|keys/...
        │  requireAppSession + Redis credential ownership
        │  forward Authorization + X-Vod-Session-Token (server-side only)
        ▼
Nest delivery (unchanged authority)
  GET /vod/delivery[/review]/sessions/:id/media|keys/...
        │  AuthGuard + VodDeliveryAuthzService + ContentKeyAuthzService
        │  playlist rewrite → Nest absolute /vod/delivery/... URIs
        ▼
BFF re-rewrites .m3u8 → /api/vod/delivery/... (same-origin, fail-closed)
```

Playback selection (server authority):

```
AuthorizedLessonWatch
  → GET /api/catalog/courses/:slug/lessons/:id/playback
  → Nest PlaybackAuthzService
       SITE_PROGRESSIVE → { playbackKind, src }
       DX_VOD           → { playbackKind, courseId, lessonId, videoAssetId }
       SPOTPLAYER / unknown → fail closed
```

---

## 2. Exact files created / modified

### Created

| Path | Role |
|---|---|
| `apps/web/lib/vod/media-path.ts` | Allowlisted session/media/key path validators |
| `apps/web/lib/vod/bff-playlist-rewrite.ts` | Nest→BFF playlist URI re-rewrite |
| `apps/web/lib/vod/nest-media-client.ts` | Binary Nest media forwarder |
| `apps/web/lib/vod/bff-media-handler.ts` | Shared authenticated media proxy |
| `apps/web/lib/vod/player-support.ts` | HLS support detection + master URL |
| `apps/web/lib/vod/attach-hls-player.ts` | Native / hls.js attach + bounded recovery |
| `apps/web/lib/vod/use-dx-vod-session.ts` | Session create / renew / revoke lifecycle |
| `apps/web/components/dx-vod-player.tsx` | Player UI |
| `apps/web/app/api/vod/delivery/sessions/...` | Student media/key routes |
| `apps/web/app/api/vod/delivery/review/sessions/...` | Review media/key routes |
| `apps/web/lib/vod/media-path.spec.ts` | Unit tests |
| `apps/web/lib/vod/bff-playlist-rewrite.spec.ts` | Unit tests |
| `apps/web/lib/vod/player-support.spec.ts` | Player unit tests (labeled stubs) |
| `apps/web/lib/vod/session-lifecycle.spec.ts` | Lifecycle helper tests |
| `apps/web/lib/vod/bff-media.integration.spec.ts` | BFF media HTTP + Redis (Nest transport stub) |
| `docs/security/DX_VOD_PHASE8_2_IMPLEMENTATION.md` | This report |

### Modified

| Path | Change |
|---|---|
| `apps/web/package.json` | Added `hls.js` |
| `apps/web/components/authorized-lesson-watch.tsx` | DX_VOD vs progressive selection |
| `apps/web/components/course-syllabus.tsx` | `hasDxVodPlayback` watch affordance |
| `apps/web/lib/catalog.ts` | Optional `hasDxVodPlayback` |
| `apps/web/app/globals.css` | `.dx-vod-player*` styles |
| `apps/web/app/api/vod/playback-sessions/[sessionId]/renew/route.ts` | `playable: true` on success / not_needed |
| `apps/web/lib/vod/bff-http.integration.spec.ts` | Align stubs with playable contract |
| `apps/api/src/vod/session/playback-session.service.ts` | ACTIVE create/validate/commit → `playable: true`; prepare pending stays `false` |
| `apps/api/src/vod/session/playback-session.integration.spec.ts` | Expect `playable: true` |
| `apps/api/src/catalog/public-media-sanitize.ts` | `hasDxVodPlayback` capability flag |
| `apps/api/src/catalog/catalog.mapper.ts` | Emit `hasDxVodPlayback` |
| `apps/api/src/catalog/playback-authz.service.ts` | DX_VOD / progressive / SpotPlayer selection |
| `apps/api/src/catalog/public-media-sanitize.spec.ts` | Flag regressions |

**Not modified:** historical Phase 1–8.1 audit docs; Nginx/DNS/CDN/MinIO/Production config; lesson progress/resume.

---

## 3. Player implementation details

- Dependency: `hls.js@^1.7.4` (bundled types).
- `detectHlsSupport`: native `application/vnd.apple.mpegurl` → native; else MSE via `Hls.isSupported()`; else explicit error (no unprotected fallback).
- `attachHlsPlayer`: states `loading | ready | playing | paused | buffering | ended | error`.
- Fatal `NETWORK_ERROR` → up to `HLS_MAX_NETWORK_RETRIES` (3) `startLoad`; fatal `MEDIA_ERROR` → up to `HLS_MAX_MEDIA_RETRIES` (2) `recoverMediaError`; then hard error.
- `xhrSetup`: `withCredentials = true` only — **no** session token headers from the browser.
- Teardown destroys HLS instance, removes listeners, clears `video.src`.
- Duplicate attach prevented per `sessionId` in `DxVodPlayer` (renew updates metadata without re-init).

AES-128 is **HLS content encryption**, not DRM — UI meta labels it as such.

---

## 4. BFF media routes and URI-rewrite behavior

| Browser path | Nest upstream |
|---|---|
| `GET /api/vod/delivery/sessions/:id/media/master.m3u8` | `/vod/delivery/sessions/:id/media/master.m3u8` |
| `.../media/:variant/index.m3u8` | matching Nest path |
| `.../media/:variant/:segment` | `stream_N/seg_M.ts` only |
| `.../keys/:keyId` | 32-hex keyId only |
| `/api/vod/delivery/review/sessions/...` | review Nest prefix when Redis `accessMode` is review |

**Channel authority:** Redis credential `accessMode` → student vs review Nest prefix. Client cannot select channel via body.

**Rewrite:** Nest playlists contain `/vod/delivery/...`. BFF rewrites only URIs under the **same sessionId + channel** tree to `/api/vod/delivery/...`. Foreign hosts, other session ids, traversal, or unexpected shapes → **fail closed** (502).

**Headers:** `Cache-Control: private, no-store…`, `Pragma: no-cache`, `Expires: 0`, `X-Content-Type-Options: nosniff`. Keys: `application/octet-stream` raw 16 bytes.

**Open proxy:** Rejected — only allowlisted `/vod/delivery/` paths built server-side from session + relative path / keyId.

---

## 5. Session lifecycle and renewal behavior

1. Load selection → opaque ids from Nest playback authz (not client-invented provider).
2. `useDxVodSession` → `POST /api/vod/playback-sessions` once per binding.
3. `playable: false` → show unplayable, revoke Nest/Redis slot, **do not** init player.
4. `playable: true` → attach player to same-origin master.
5. Renew timer uses Phase 8.1 BFF renew only (`renewInFlightRef` prevents concurrent loops).
6. Generation counter ignores stale async responses.
7. Cleanup on unmount / lesson-asset switch revokes session (`keepalive`); mere React re-renders do not re-run effect deps → no spurious revoke.
8. No second renewal mechanism.

### Contract conflict resolved (documented)

Phase 8.1 left Nest `playable: false` because media was out of scope. Phase 8.2 enables media delivery, so **ACTIVE** create / validate / commit responses now return `playable: true`. **ROTATION_PENDING** prepare remains `playable: false`. Historical 8.1 docs were not rewritten.

---

## 6. Security controls

| Control | Status |
|---|---|
| Authenticate every media request (app session) | Yes |
| Validate playback session via Redis + Nest delivery authz | Yes (Nest unchanged authority) |
| Session token never in URL / localStorage / sessionStorage / JSON to browser | Yes |
| Key bytes only via authorized media path | Yes |
| No filesystem / storage path exposure | Yes |
| Path traversal / malformed ids rejected | Yes |
| No client-chosen accessMode / ownership | Yes |
| Fail closed on rewrite escape | Yes |
| Rate limits / Nest fail-closed | Unchanged |
| Catalog sanitization (no paths/keys) | Preserved; additive boolean only |

---

## 7. Test commands and exact results

```text
cd apps/web && pnpm test
→ exit 0 — 10 files, 57 passed

cd apps/web && pnpm typecheck
→ exit 0

cd apps/web && pnpm lint
→ exit 0 (pre-existing img warnings only)

cd apps/api && pnpm test
→ exit 0 — 56 files, 255 passed (includes delivery, session, catalog sanitize)

cd apps/api && pnpm typecheck
→ exit 0
```

---

## 8. Real integration coverage versus mocks

| Area | Real | Labeled stub |
|---|---|---|
| BFF media Route Handlers + Redis store + rewrite + headers | Real | Nest media `fetch` transport stub |
| BFF session HTTP (Phase 8.1 suite) | Real handlers + Redis | Nest JSON transport stub |
| Nest delivery authz / playlist / key | Real DB+storage suites (`vod-delivery.*`) | — |
| Nest session create/renew continuity | Real Nest+Redis suites | — |
| Player native / hls.js / recovery / teardown | Unit with injected video + fake Hls | Not a browser E2E |
| Catalog sanitize / playback selection flags | Real unit/mapper | — |

**Do not treat** BFF media tests with stubbed Nest transport as end-to-end Nest AuthGuard verification — that remains Nest delivery suites.

---

## 9. Known limitations and unresolved findings

1. **No packed-asset browser E2E** in this phase (no Production media, no MinIO/CDN).
2. **BFF media Nest hop is stubbed** in web integration tests; combine with Nest delivery suites for full chain confidence.
3. **Progress / resume** explicitly out of scope (Phase 8.3+).
4. **Review vs student URL path** is present for playlist URI continuity; channel still forced from Redis `accessMode` (hitting the “wrong” prefix with the wrong mode still talks to Nest with credential-derived channel).
5. **SESSION_SECRET coupling** for credential AEAD remains Phase 8.1 residual (M1) — not changed here.
6. **Public `hasDxVodPlayback`** is a capability hint only; entitlement + provider authority remain server-side on playback/session endpoints.
7. Revoke on `playable:false` create path is best-effort; if revoke fails, Nest slot may remain until TTL (fail visible to user).

---

## 10. Explicit confirmation — Production not touched

- No Production deployment, migration, Nginx, DNS, CDN, MinIO, or external DRM work.
- Development environment only.
- No automatic migration of legacy lessons to `DX_VOD`.
- SpotPlayer and `SITE_PROGRESSIVE` paths preserved.
- Phase 8.3 (progress/resume) not started.

---

## Implementation map (recon summary)

| Contract | Path |
|---|---|
| Nest delivery controller | `apps/api/src/vod/delivery/vod-delivery.controller.ts` |
| Nest delivery service + rewrite | `apps/api/src/vod/delivery/vod-delivery.service.ts`, `playlist-rewrite.ts` |
| Nest session / playable | `apps/api/src/vod/session/playback-session.service.ts` |
| Nest playback selection | `apps/api/src/catalog/playback-authz.service.ts` |
| BFF session lifecycle | `apps/web/app/api/vod/playback-sessions/**` |
| BFF media | `apps/web/app/api/vod/delivery/**` + `lib/vod/bff-media-handler.ts` |
| Player | `apps/web/components/dx-vod-player.tsx`, `lib/vod/attach-hls-player.ts` |
| Wire-up | `apps/web/components/authorized-lesson-watch.tsx` |

**Ready for independent adversarial audit of Phase 8.2.** Do not treat this document as acceptance.
