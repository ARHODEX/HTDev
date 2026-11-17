# DX VOD — Phase 8.4 Independent Hostile Acceptance Audit

**Date:** 2026-11-17  
**Mode:** READ-ONLY / ADVERSARIAL / INDEPENDENT  
**Environment:** Development only  
**Implementation report under review:** `docs/security/DX_VOD_PHASE8_4_IMPLEMENTATION.md`  
**Auditor stance:** Do not trust the implementation report without source/test verification.

---

## 1. Executive verdict

**CONDITIONAL PASS**

No Critical or High findings. Authorization fail-closed behavior, bounded retries, ABR/manual Auto semantics (per hls.js 1.7.4), native honesty, renewal non-teardown, and Phase 8.3 progress hooks hold under code review and unit/integration evidence.

Residual risks are Limited (Low / Informational): sticky diagnostics after recovery, duplicate-label UX, lifetime (not per-episode) retry counters, auth classification dependence on `response.code`, and absence of real-browser ABR E2E. Prior Phase 8.3 debt (M-83-1 / M-83-3 / M-83-4) is **not** reopened; no new 8.4 defect of that class was found.

---

## 2. Scope and exclusions

**In scope:** Phase 8.4 ABR config, quality discovery/selector, HLS error classification, bounded recovery, diagnostics/privacy, renewal continuity interaction, Phase 8.3 regression surface for quality/progress, native HLS honesty claims.

**Excluded:** Production infrastructure; Phase 8.5; re-litigation of accepted Phase 8.1; reopening 8.2/8.3 without concrete new regression; implementing fixes; modifying source/tests/migrations/prior audit docs.

**Not claimed:** Real Safari/Chrome device ABR or manual-quality E2E (not executed).

---

## 3. Files / functions inspected

| Path | Focus |
|---|---|
| `apps/web/lib/vod/hls-quality.ts` | `labelForLevel`, `mapHlsLevels`, `classifyHlsFailure`, `DX_HLS_ABR_CONFIG`, `DxPlayerDiag` |
| `apps/web/lib/vod/attach-hls-player.ts` | `attachHlsPlayer`, Auto/manual API, ERROR handler, destroy/cleanup, diag |
| `apps/web/lib/vod/player-support.ts` | `HLS_MAX_NETWORK_RETRIES` (3), `HLS_MAX_MEDIA_RETRIES` (2), support detect |
| `apps/web/components/dx-vod-player.tsx` | Attach-once-per-`sessionId`, quality `<select>`, native note, progress hooks |
| `apps/web/lib/vod/hls-quality.spec.ts` | Unit coverage for labels/classify/ABR constants |
| `apps/web/lib/vod/player-support.spec.ts` | Attach stubs: Auto/manual, auth no-retry, network bound, native |
| `apps/web/package.json` + `node_modules/hls.js` | Installed **1.7.4**; `DefaultConfig` / `hls.d.ts` / `hls.js` semantics |
| Phase 8.1–8.3 surfaces (smoke only) | BFF media/session/progress/delivery suites |

---

## 4. HLS.js version and configuration verification

| Claim | Evidence |
|---|---|
| Dependency | `apps/web/package.json`: `"hls.js": "^1.7.4"` |
| Installed | `apps/web/node_modules/hls.js/package.json` → **1.7.4** |
| Options vs `Hls.DefaultConfig` | All `DX_HLS_ABR_CONFIG` keys present: `enableWorker`, `lowLatencyMode`, `capLevelToPlayerSize`, `startLevel`, `abrEwmaDefaultEstimate`, `abrBandWidthFactor`, `abrBandWidthUpFactor`, `maxStarvationDelay`, `maxLoadingDelay`, `maxBufferLength`, `maxMaxBufferLength`, `maxBufferHole` |
| `startLevel: -1` | hls.js docs in bundle: “**-1 : automatic start level selection**” (`hls.js` ~42268–42271) |
| `currentLevel = -1` | `hls.d.ts` setter: “**Set to -1 for automatic level selection**” |
| Manual `currentLevel = index` | Same setter: immediate level; flushes buffer; disables Auto until `-1` |

**ABR oscillation:** `abrBandWidthFactor: 0.85` (stricter than default 0.95) and `abrBandWidthUpFactor: 0.7` (default) are conservative; `maxMaxBufferLength: 60` ≪ default 600. No contradictory live/LL settings (`lowLatencyMode: false`). No evidence of intentionally oscillating config.

**Player-size capping:** `capLevelToPlayerSize: true` drives `autoLevelCapping` only while Auto is enabled (`capLevelController` checks `hls.autoLevelEnabled`). Manual `currentLevel = N` is not silently rewritten to Auto by this path.

---

## 5. ABR and manual selection findings

| Check | Result |
|---|---|
| Auto uses ABR | Yes — `startLevel: -1`, post-`MANIFEST_PARSED` re-affirm `currentLevel = -1` when `mode === "auto"` |
| Manual constrains to selected available index | Yes — `setManualLevel` requires `levels.some(l => l.index === index)` then sets `hls.currentLevel` |
| Return to Auto restores adaptive | Yes — `setAuto` → `mode="auto"`, `selectedLevel=-1`, `hls.currentLevel=-1` |
| UI Auto cannot leave manual active | Select value is `"auto"` iff `diag.mode !== "manual"`; `onQualityChange("auto")` calls `setAuto()` |
| Levels from manifest only | `mapHlsLevels` maps provided array; no fabricated 1080p (unit-tested) |
| Indexes bound to manifest order | Index = array position from `MANIFEST_PARSED` / `hls.levels` |
| Malformed metadata | Missing height → bitrate label or `"کیفیت"`; nullables stored safely |
| Duplicate resolutions | Labels can collide (e.g. two `"720p"`); option `value` is still distinct index — **L-84-2** |
| Selected vs effective | Mode/selectedLevel vs `currentLevel`/`loadLevel` + height — distinct in `getDiag` / chrome copy |
| Reset / new session | Attach key is `sessionId`; destroy + clear levels/diag on new attach |
| Keyboard / a11y | Native labeled `<select>` + `aria-describedby`; no custom widget regression found |
| Native | `qualityControlsAvailable: false`; UI note; `setManualLevel` returns false |

---

## 6. Authorization / error classification findings

Handler: `attachHlsPlayer` ERROR path (`attach-hls-player.ts` ~226–284) + `classifyHlsFailure`.

| Check | Result |
|---|---|
| HTTP 401/403 → auth | `responseCode` from `data.response.code`; classify returns `"auth"`; fatal path stops with Persian access message; **no** `startLoad` |
| Auth does not retry | Unit: `does not retry auth failures indefinitely` — `startLoad` not called on fatal 403 |
| Playlist / manifest / segment / key | Real `Hls.ErrorDetails` strings adversarially classified (see below) |
| Key failure → no insecure URL fallback | No alternate unprotected `src`; MSE path only retries same hls instance / errors out |
| Missing response metadata | Falls through to network/media budgets — **does not** treat as authorized success (**L-84-4**) |
| Generic network ≠ success | Fatal network eventually `safeError`; non-fatal only updates diag |
| Message disclosure | Fixed Persian strings only; no tokens/keys/URLs/paths |
| Retry bypass BFF/Nest | `xhrSetup` sets `withCredentials` only; no bearer injection in player |
| Fatal after budget | Network ≤3 `startLoad`; media ≤2 `recoverMediaError`; other fatal stops |

**Adversarial classify (real ErrorDetails, Node import of `hls-quality.ts` against hls.js 1.7.4):**

| Input | Result |
|---|---|
| `keyLoadError` + 403 | `auth` |
| `keyLoadError` (no code) | `key` |
| `manifestLoadError` + 401 | `auth` |
| `levelLoadError` | `playlist` |
| `fragLoadError` ± 500 | `segment` |
| `fragDecryptError` / `bufferAppendError` (media) | `media` |
| missing details, `networkError` | `network` |
| `keySystemLicenseRequestFailed` | `key` (substring `"key"`) — **I-84-3** |

---

## 7. Retry and recovery findings

| Item | Determination |
|---|---|
| Max network recoveries | 3 (`HLS_MAX_NETWORK_RETRIES`) — verified in unit loop |
| Max media recoveries | 2 (`HLS_MAX_MEDIA_RETRIES`) — constant enforced; **media loop not fully stub-exercised** (**I-84-5**) |
| Counter scope | **Per player lifecycle** (closure vars; never reset on successful playback) |
| Intentional? | Yes — prevents unbounded `startLoad` / `recoverMediaError`; tradeoff: flaky networks can exhaust budget early (**L-84-3**) |
| Auth fatal | No recovery calls |
| Duplicate HLS instances | Single `hls` per attach; destroy nulls instance; React effect destroys previous on session change |
| Listener / timer leaks | Video listeners removed in `destroy`; progress interval cleared in player effect cleanup |
| Progress on network recovery | `startLoad` only — does not reset `video.currentTime` or progress hooks |

---

## 8. Renewal continuity findings

- Attach effect depends on `sessionId` / status / accessMode; explicit comment + guard skips re-init when `sessionId` unchanged (`dx-vod-player.tsx` ~84–121).
- Manual/Auto state lives in attach closure → preserved across renew metadata updates.
- No second renew mechanism introduced in 8.4 files.
- No session token / content key moved into `localStorage` / `sessionStorage` in player or attach path.
- Revoked/expired delivery still depends on BFF/Nest 401/403 → auth stop (Phase 8.2 surface; not re-audited in full).

---

## 9. Phase 8.3 regression findings

- Quality change does not call `persist`; progress remains pause / ended / interval only.
- Resume applied once per attach (`resumeAppliedRef`); quality switches do not clear it.
- Lesson/session change destroys player and resets levels/diag/`resumeAppliedRef`.
- Cleanup: attach destroy + progress listener/interval teardown unchanged in structure.
- **M-83-1 / M-83-3 / M-83-4** remain documented technical debt; **no new 8.4 defect** of those classes identified.

---

## 10. Native HLS limitations

- Native path sets same-origin `masterUrl`, cleans `src` on destroy (unit-tested).
- Quality controls gated: `showQuality` requires `qualityControlsAvailable === true && levels.length > 0`.
- Honest copy: «پخش بومی HLS — انتخاب کیفیت دستی در این مرورگر در دسترس نیست.»
- Diag: `effectiveLevel` / `effectiveHeight` null on native — does not fabricate resolution.
- **No real-browser E2E** executed — Development non-blocker per audit rules (**I-84-2**).

---

## 11. Diagnostics / privacy findings

- Mode, selectedLevel, effectiveLevel/Height, support, `lastFailure` enum only.
- Chrome shows Auto/manual with effective label; buffering may append failure hint.
- **`lastFailure` never cleared to `"none"` after successful recovery** → can look stale while buffering after a recovered blip (**L-84-1**).
- No player logging of session tokens, content keys, Authorization headers, Redis credentials, or private storage paths.

---

## 12. Tests executed and actual exit codes

| Command | Exit | Notes |
|---|---|---|
| `apps/web` `pnpm test` | **0** | 12 files / **65** tests |
| `apps/web` `pnpm typecheck` | **0** | |
| `apps/api` `pnpm vitest run src/vod/progress src/vod/session/playback-session.integration.spec.ts src/vod/delivery/playlist-rewrite.spec.ts` | **0** | 4 files / **23** tests (focused smoke) |
| `apps/api` `pnpm test` (full suite, first pass) | **1** | 262 pass / **1 fail** — flaky M3 assertion (below) |
| `apps/api` `pnpm test` (full suite, immediate re-run) | **0** | **263** / 263 |

**Flake note (not Phase 8.4):** `vod-delivery.m3-e2e.spec.ts` asserts AES key body `toString("utf8")` must not match `/wrappedKey|\{/`. Random 16-byte keys contain `{` as UTF-8 ~6% of trials — pre-existing brittle assertion; delivery still returned correct 16-byte key (`equals(aesKey)` passed). Recorded as **I-84-4**.

---

## 13. Mock vs real integration / browser coverage

| Kind | Coverage |
|---|---|
| Unit (labeled hls.js / video stubs) | Level discovery, manual↔Auto, native no controls, auth no-retry, network retry bound, ABR constants |
| Adversarial Node classify vs real ErrorDetails | Executed during this audit (not a committed test) |
| Real Nest/BFF/session/progress/delivery | Focused + full API suites (above) |
| Real browser E2E (Chrome/Safari ABR UI) | **Not executed** |

Do **not** treat unit stubs as cross-device playback proof.

---

## 14. Findings (severity + evidence)

### L-84-1 — Sticky `lastFailure` after recovery
- **Where:** `attach-hls-player.ts` ERROR handler / `getDiag` — `lastFailure` set on error, never reset on successful `LEVEL_SWITCHED` / playing.
- **Repro:** Fatal-or-nonfatal network blip updates diag; recovery succeeds; chrome may still show failure hint while `uiState === "buffering"`.
- **Impact:** Misleading diagnostics only; no auth/security effect.
- **Likelihood:** Moderate on flaky networks.
- **Remediation:** Clear `lastFailure` to `"none"` on successful level switch / `playing`.
- **Blocks Dev acceptance?** No.

### L-84-2 — Duplicate resolution labels
- **Where:** `labelForLevel` / selector options in `dx-vod-player.tsx`.
- **Repro:** Manifest with two variants in the same height band → identical `"720p"` option text; values differ by index.
- **Impact:** UX confusion; selection still works by index.
- **Likelihood:** Low–moderate depending on packager.
- **Remediation:** Disambiguate with bitrate (or width) when labels collide.
- **Blocks Dev acceptance?** No.

### L-84-3 — Retry counters are lifecycle-scoped
- **Where:** `networkRetries` / `mediaRetries` in `attachHlsPlayer` closure.
- **Repro:** Three recovered fatal network errors over a long session → fourth fatal network fails immediately without further `startLoad`.
- **Impact:** Earlier hard-stop under intermittent failure; prevents infinite retry (security/reliability positive).
- **Likelihood:** Low–moderate on bad networks.
- **Remediation (optional):** Reset counters after sustained healthy playback if product wants per-episode budgets — document intentionally either way.
- **Blocks Dev acceptance?** No (behavior is bounded and intentional).

### L-84-4 — Auth stop depends on `response.code` presence
- **Where:** `attach-hls-player.ts` ~229–248; `classifyHlsFailure`.
- **Repro:** Fatal network error that is actually 403 but lacks `data.response.code` → classified non-auth → up to 3 `startLoad` then stop.
- **Impact:** Brief retry of unauthorized fetches; **not** an authorization bypass or insecure fallback; still same-origin BFF.
- **Likelihood:** Low if hls.js XHR populates `response.code` (normal for HTTP failures).
- **Remediation:** Also inspect `data.response` text/status heuristics or Nest/BFF error bodies already mirrored — keep fail-closed.
- **Blocks Dev acceptance?** No.

### I-84-1 — Implementation report accuracy
Report claims match inspected code for ABR, selector, auth stop, renew attach-once, native honesty. No material overclaim found beyond missing browser E2E (already disclosed).

### I-84-2 — No real-browser ABR/quality E2E
Documented limitation; not a Development failure criterion alone.

### I-84-3 — `details.includes("key")` matches EME `KEY_SYSTEM_*`
DX path is AES-128; EME errors unlikely. Classification naming only; no insecure fallback.

### I-84-4 — Pre-existing flaky M3 key UTF-8 assertion
Unrelated to 8.4; full suite exit 1 then 0 on re-run. Hygiene only.

### I-84-5 — Media recovery path lightly tested
Constants enforced; network bound unit-tested; media `recoverMediaError` loop not equivalently stubbed.

---

## 15. Explicit Development acceptance decision

**CONDITIONAL PASS — Development acceptance for Phase 8.4.**

Proceeding to later phases is allowed with residual Low/Informational items tracked. Do not treat this as Production readiness or as clearance of M-83-* debt.

---

## 16. Integrity confirmation

- **No source files modified** during this audit.
- **No tests, migrations, or prior audit reports modified.**
- **Only deliverable created:** `docs/security/DX_VOD_PHASE8_4_INDEPENDENT_AUDIT.md`.
- **Production was not touched** (no deploy, Nginx, DNS, CDN, MinIO, DRM, or Production config changes).
- **Phase 8.5 was not started.**
- **No fixes implemented.**
