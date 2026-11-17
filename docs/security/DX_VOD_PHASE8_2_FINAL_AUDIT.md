# DX VOD — Phase 8.2 Final Hostile Acceptance Audit

**Date:** 2026-11-17  
**Mode:** READ-ONLY / ADVERSARIAL / INDEPENDENT  
**Scope:** Secure HLS player + same-origin BFF media delivery (Development)  
**Inputs verified:** Source under `apps/web/lib/vod/**`, `apps/web/app/api/vod/delivery/**`, player components, Nest delivery/session/catalog playback authz, Phase 7/8.1 contracts, and executed test suites — **not** the implementation report alone.

---

## 1. Executive verdict

### **CONDITIONAL PASS**

No Critical findings. No High findings that enable unauthorized media access, key exposure, cross-user/cross-session credential theft, arbitrary upstream proxying, broken Phase 8.1 two-phase renewal for an actively held session, or forged playback-provider authority.

One **Medium** finding remains: client lifecycle can abandon Nest+Redis sessions after a successful create when the React effect is cancelled before the create response is adopted (Strict Mode remount / rapid unmount / lesson switch). This does **not** hand media credentials to another principal, but it does pressure concurrent-session slots and weakens cleanup correctness.

Remaining items are Low / informational and do not block Development acceptance under the stated CONDITIONAL PASS rule.

**Phase 8.3 was not started.** This audit did not modify source, tests, migrations, or dependencies.

---

## 2. Findings

### M-82-1 — Orphan ACTIVE session when create completes after effect cancel

| | |
|---|---|
| **Severity** | **Medium** |
| **Area** | Player session lifecycle / concurrent-slot hygiene |
| **Location** | `apps/web/lib/vod/use-dx-vod-session.ts` ~164–215 (create success path), ~227–246 (cleanup) |

**Issue.** On cleanup, `cancelled = true` and revoke runs only if `sessionRef.current` already holds a sessionId. If `POST /api/vod/playback-sessions` succeeds (Nest ACTIVE + Redis credential written) and then the effect observes `cancelled` / stale generation **before** assigning `sessionRef`, the handler returns without revoke:

```174:183:apps/web/lib/vod/use-dx-vod-session.ts
        if (cancelled || generation !== generationRef.current) return;
        if (!res.ok) { ... }
        const data = (await res.json()) as DxVodSessionMeta;
        if (cancelled || generation !== generationRef.current) return;
```

Triggers include React Strict Mode double-mount, dialog close during create, and rapid lesson/asset switching.

**Impact.** Same-user orphaned ACTIVE Nest sessions + Redis credentials until expiry / concurrent eviction. Not cross-user media access (sessionId discarded client-side; tokens never in browser storage). Can exhaust concurrent slots and cause sibling revoke under Nest’s limit.

**Not shown:** authorization bypass, key leak, or open proxy.

**Evidence gap:** No React lifecycle / Strict Mode test covers revoke-on-abandon-after-create.

---

### L-82-1 — Silent ignore of revoke transport failures

| | |
|---|---|
| **Severity** | Low |
| **Location** | `use-dx-vod-session.ts` ~234–244, ~187–196 |

Revoke uses `.catch(() => undefined)`. Failed revoke leaves Nest ACTIVE until TTL/expiry. Media still requires Redis + Nest authz; without Redis entry BFF returns `session_missing`. Residual slot hygiene only.

---

### L-82-2 — Attach effect re-inits HLS on every `sessionState` identity change

| | |
|---|---|
| **Severity** | Low (correctness/UX, not authz) |
| **Location** | `apps/web/components/dx-vod-player.tsx` ~50–82 |

Effect depends on `[sessionState]`. Cleanup always clears `initKeyRef` and destroys the player **before** the “same sessionId skip” check can run. Successful renew therefore tears down and re-attaches HLS. Bounded retries still apply; no unprotected URL fallback.

---

### L-82-3 — Progressive selection accepts `src` without requiring `playbackKind`

| | |
|---|---|
| **Severity** | Low (defense-in-depth) |
| **Location** | `apps/web/components/authorized-lesson-watch.tsx` ~76–83 |

`playbackKind === "SITE_PROGRESSIVE" || data.src?.trim()` could treat a `src`-only payload as progressive. Authority remains Nest `PlaybackAuthzService` (client cannot invent Nest responses). DX_VOD still requires Nest `playbackKind: "DX_VOD"` and opaque ids; session create re-checks `playback-context`.

---

### Closed / no finding (audited)

| ID | Claim | Result |
|---|---|---|
| C-URI | Playlist rewrite escapes BFF / open proxy | **Closed** — see Audit 1 |
| C-KEY | Key weaker than segment / key leak in JSON | **Closed** — see Audit 2 |
| C-PLAY | Pending rotation playable / revoked playable | **Closed** — see Audit 4 |
| C-SRC | Client forges DX_VOD / review channel | **Closed** — see Audit 5 |
| C-HLS | Infinite retry / silent unprotected fallback | **Closed** — see Audit 3 |

---

## 3. Evidence by audit area

### Audit 1 — Playlist rewriting

**Nest (Phase 7)** — `apps/api/src/vod/delivery/playlist-rewrite.ts`:
- Plain URI lines → normalized relative refs only (`stream_N/index.m3u8`, `seg_N.ts`); rejects `://`, `..`, absolute paths.
- `#EXT-X-KEY` → URN → session key URL; unknown URI rejected.
- Other `#` tags with `URI=` or `://` rejected (covers MAP / MEDIA / I-FRAME-STREAM-INF / SESSION-KEY).

**BFF (Phase 8.2)** — `apps/web/lib/vod/bff-playlist-rewrite.ts`:
- Accepts only Nest absolute prefixes for **same `sessionId` + channel**.
- Re-writes to `/api/vod/delivery[/review]/sessions/{sessionId}/...`.
- Foreign hosts, other session ids, query strings, traversal → `MediaPathError`.
- `#EXT-X-KEY` must match same-session Nest key prefix + 32-hex keyId.
- Non-KEY comment tags with `URI=` / `://` rejected (fail closed).

**Upstream construction** — `nestUpstreamPath` / `nestVodMediaFetch`: only allowlisted `/vod/delivery/...` built from validated session + relative path/keyId; rejects `://`, `..`, `?`.

**Tests (real assertions, not name-only):**
- Unit: `bff-playlist-rewrite.spec.ts` (master/variant rewrite; evil host; cross-session; evil key).
- Unit: `media-path.spec.ts` (traversal / malformed).
- Nest: `playlist-rewrite.spec.ts`, delivery integration/E2E suites.
- BFF media integration asserts rewritten master does not retain Nest-absolute line prefix `(^|\n)/vod/delivery/sessions/`.

**Gap:** No fixture-driven test of Nest→BFF for `#EXT-X-MAP` specifically; rejection is covered by the generic `URI=` rule on both Nest and BFF.

---

### Audit 2 — Key and segment delivery

| Control | Evidence |
|---|---|
| App auth every media request | `handleBffMediaRequest` → `requireAppSession()` before Redis/Nest |
| Redis ownership | `getCredential(auth.user.id, sessionId)`; mismatch → 403; missing → 404 |
| Nest token server-side only | `nestVodMediaFetch` sets `X-Vod-Session-Token` from Redis entry; never returned in JSON |
| Nest authz every delivery | Nest controllers call `deliverPlaylistOrSegment` / `deliverContentKey` → `VodDeliveryAuthzService` (+ `ContentKeyAuthzService` for keys) |
| Key ≥ segment | Key path runs **both** keyAuthz and deliveryAuthz (`vod-delivery.service.ts` 126–140) |
| Exact bytes | `Buffer.from(arrayBuffer)` → `Uint8Array` response; keys forced `application/octet-stream` |
| Cache / MIME | `private, no-store…`, `nosniff`; playlists `application/vnd.apple.mpegurl` after rewrite |
| Upstream failure ≠ empty 200 | Non-OK Nest → `ok: false`; connection error → 503; rewrite failure → 502 |

**Tests:** `bff-media.integration.spec.ts` (unauth, missing cred, cross-user, traversal, rewrite headers, segment, key, upstream 403/503) uses **real Route Handlers + real Redis**; Nest media hop is a **labeled fetch stub**. Nest key/segment authz proven in `vod-delivery.integration.spec.ts` / `vod-delivery.m3-e2e.spec.ts` (real Nest + DB + storage).

---

### Audit 3 — Player and session lifecycle

| Scenario | Assessment |
|---|---|
| Strict Mode double mount | **M-82-1** — may orphan first create; second create proceeds |
| Rapid lesson switch | Old cleanup revokes `sessionRef` if set; in-flight create → **M-82-1** |
| Create after unmount | Cancelled path drops response; **no revoke** if never adopted → **M-82-1** |
| Renew during switch | `cancelled` / generation guards ignore stale renew; cleanup clears timer |
| Renew concurrent revoke | Client stops using session; Redis/Nest race may leave short-lived cred; media still Nest-gated |
| Stale renew vs newer generation | Checked before `setState` (~117, ~130) |
| Revoke failure | **L-82-1** |
| Multiple tabs | Separate creates; Nest concurrent limit applies; no shared browser token store |
| Repeated init | Attach once per sessionId intent; renew currently re-attaches (**L-82-2**) |
| Fatal network/media | Bounded retries (`HLS_MAX_NETWORK_RETRIES=3`, `HLS_MAX_MEDIA_RETRIES=2`) then hard error; no unprotected URL |
| Native HLS teardown | `removeAttribute('src')` + `load()` |

**No evidence** of cross-user session leak, infinite retry, or silent unprotected progressive fallback.

---

### Audit 4 — Playable contract

| Path | `playable` | Gate |
|---|---|---|
| Nest `createSession` | `true` | New row `status: ACTIVE` after entitlement |
| Nest `validateSession` | `true` | `loadAndVerifyToken` requires ACTIVE, non-revoked, non-expired |
| Nest `prepareRenewSession` | `false` | Explicit pending; old token still valid |
| Nest `commitRenewSession` | `true` | After commit to ACTIVE (+ entitlement re-check M-H1-2) |
| BFF renew `not_needed` / success | `true` | Reflects ACTIVE credential; delivery still Nest-authz |
| Revoke | N/A | Status REVOKED; validate/delivery fail |

Pending rotation cannot be treated as playable by Nest prepare. Expired/revoked/wrong-token cannot pass `loadAndVerifyToken`. Phase 8.1 two-phase prepare→Redis→commit→promote unchanged in renew route; API renew/continuity suites still pass (exit 0).

---

### Audit 5 — Playback source authority

- DX_VOD selection: Nest `PlaybackAuthzService.lessonPlayback` after entitlement; returns opaque ids only (`playback-authz.service.ts` 59–70).
- BFF create re-validates `playback-context` + `canCreateDxVodSession` + `videoAssetId` match; rejects client `accessMode`.
- `SITE_PROGRESSIVE`: same authorized `src` path; `LessonWatch` unchanged.
- SpotPlayer: forbidden on Nest for SPOTPLAYER provider / spot-protected non-preview.
- Unknown provider: `ForbiddenException` (fail closed).
- Public `hasDxVodPlayback`: boolean capability only in catalog mapper/sanitize; no asset id/path; watch UI still calls authorized playback endpoint.

---

## 4. Real vs mocked test coverage

| Suite | Real | Stub / mock |
|---|---|---|
| `apps/web` `bff-media.integration.spec.ts` | Next Route Handlers, Redis credential store, rewrite, headers | Nest media `fetch` transport (**labeled**) |
| `apps/web` `bff-http.integration.spec.ts` | Handlers, Redis, CSRF | Nest JSON `fetch` stub |
| `apps/web` playlist / media-path / player-support / session-lifecycle | Pure unit | Fake `HTMLVideoElement` / fake Hls (**not browser E2E**) |
| Nest `vod-delivery.integration` / `m3-e2e` | Nest HTTP, DB, storage, authz | — |
| Nest `playback-session` / renew / continuity | Nest + DB (+ Redis where stated) | — |
| Catalog `public-media-sanitize.spec` | Mapper/sanitize unit | — |

**Executed (read-only):**
- `apps/web && pnpm test` → **exit 0** (10 files, 57 tests)
- `apps/api && pnpm test` → **exit 0** (56 files, 255 tests)

Do **not** treat stubbed Nest BFF media tests as full-stack Nest AuthGuard E2E. Do **not** treat HLS unit stubs as browser E2E.

---

## 5. Regression assessment

| Surface | Assessment |
|---|---|
| Nest delivery authz / AES-128 key path | Unchanged authority; suites green |
| Phase 8.1 BFF renew two-phase + Redis | Intact; web + Nest renew suites green |
| SITE_PROGRESSIVE catalog playback | Still Nest progressive `src` after entitlement |
| SpotPlayer | Still blocked on protected non-preview / SPOTPLAYER provider |
| Catalog sanitization | No path/key leak; additive `hasDxVodPlayback` boolean only |
| Historical Phase 1–8.1 audit docs | Untouched by this audit |

---

## 6. Development acceptance decision

**Accept Phase 8.2 for Development under CONDITIONAL PASS.**

Conditions / residuals OWNER should acknowledge:
1. **M-82-1** — orphan session on cancel-after-create (Strict Mode / rapid teardown); remediate in a later hardening pass if concurrent-slot hygiene must be airtight.
2. No Production deployment implication from this verdict.
3. No browser packed-HLS E2E in this phase.
4. AES-128 remains content encryption, not DRM.

**Do not start Phase 8.3** until OWNER explicitly authorizes progress/resume scope.

---

## 7. Explicit statements

- This audit **did not** modify source code, tests, migrations, dependencies, or historical audit documents.
- **Phase 8.3 was not started.**
- Production infrastructure was not inspected or proposed for deployment.
- Verdict is independent of `DX_VOD_PHASE8_2_IMPLEMENTATION.md` claims except where source/tests corroborated them.
