# DX VOD — Phase 7.4 Independent M3 Acceptance Audit

**Date:** 2026-11-16  
**Mode:** Adversarial audit-only (no code or test modifications)  
**Scope:** M3 Real HTTP E2E verification under Phase 7 Development conditional acceptance  
**Phase 8 / Production / Nginx / MinIO / Player:** Unauthorized and not started  

---

## 1. Executive verdict

# **PASS**

The M3 suite in `vod-delivery.m3-e2e.spec.ts` **genuinely exercises the production security path over HTTP**: real `AuthGuard` → real `SessionService` → real delivery controllers → real `VodDeliveryService` → real entitlement / playback-session / key authz → real `LocalObjectStorage`.

No relevant guard or authorization provider is overridden. The prior mocked HTTP suite is absent. Core Student/Review authorization, playlist/segment/key delivery, and post-session revocation cases are proven with real HTTP requests where product flow allows a session to exist.

**No Critical or High findings.** Remaining items are Low (coverage gaps / isolation hygiene) and do **not** block M3 Development acceptance.

This audit does **not** authorize Phase 8, Production hardening, or changes to the OWNER Phase 7 decision document.

---

## 2. Dependency authenticity matrix

| Dependency | Wired how | Affects security decision? | Verdict |
|------------|-----------|----------------------------|---------|
| `AuthGuard` | `@UseGuards` on controllers; IdentityModule provider; **no** `overrideGuard` | Yes — user session | **Real** |
| `SessionService` | Injected into AuthGuard; used for fixture `login()` via `app.get` | Yes | **Real** |
| `RateLimitStubGuard` | `@UseGuards`; not overridden | Soft deny under load only | **Real** (dev memory) |
| `VodDeliveryService` | Controller ctor; VodModule provider; no mock | Yes | **Real** |
| `VodDeliveryAuthzService` / `ContentKeyAuthzService` / `VodEntitlementService` / `PlaybackSessionService` | Via VodDeliveryService | Yes | **Real** |
| Controllers / Nest routing | `VodDeliveryE2EModule` → VodModule | Yes | **Real** |
| `LocalObjectStorage` | ObjectStorageModule → OBJECT_STORAGE | Path/get only after authz | **Real** |
| `VIDEO_*_ROOT` | Temp dir env in `beforeAll` | Isolation only; same adapter | **Substituted roots** |
| `VOD_CONTENT_KEY_SECRET` | Test secret | Unwrap fallback only (key file present) | **Test secret** |
| Fixture `PrismaClient` | Separate from Nest `PrismaService` | Same `DATABASE_URL` for rows AuthGuard reads | **Real DB**, dual client |

DI checks (`m3-e2e.spec.ts` 185–196) resolve tokens from the **same** Nest app that serves HTTP (`app.get(...)`). `AuthGuard` / `VodDeliveryService` are default singletons — the instances asserted are the ones used on the request path. No `vi.fn`, `useValue` stubs, or `overrideProvider` in the E2E module/spec.

---

## 3. HTTP request-path trace (authorized student master)

```
supertest GET /vod/delivery/sessions/:id/media/master.m3u8
  + X-Session-Token  → AuthGuard.extractSessionToken / findValidSession (SessionService+Prisma)
  + X-Vod-Session-Token
  → RateLimitStubGuard (vod_delivery_media)
  → VodDeliveryController.masterPlaylist → sendMedia(channel=student)
  → VodDeliveryService.deliverPlaylistOrSegment
       → VodDeliveryAuthzService.authorize
            → PlaybackSessionService.requireValidSession
            → VodEntitlementService.assertCanPlay
            → version + content-key binding
       → assertSafeHlsRelativePath / buildPackageObjectKey
       → LocalObjectStorage.get("package", …)
       → rewriteHlsPlaylist (channel-specific URLs)
  → Cache-Control: no-store + body
```

Key path additionally runs `ContentKeyAuthzService.authorize` then `loadRawKeyBytes` (storage 16-byte object preferred).

Evidence distinguishing layers:

- Missing user token → AuthGuard 401 (`ورود لازم است` path).  
- Valid user, missing vod token → controller `extractVodSessionToken` 401 (`توکن نشست پخش`).  
- Valid tokens, revoked entitlement → service/authz 403/404 after HTTP enter.

---

## 4. Scenario-by-scenario coverage

Legend: **HTTP** = real request through Nest; **Create** = real `PlaybackSessionService.createSession` denial (no issued delivery session).

| Test name | Mechanism | Real security path? | Notes |
|-----------|-----------|---------------------|-------|
| missing user session → 401 | **HTTP** | Yes (AuthGuard) | |
| invalid user session → 401 | **HTTP** | Yes (AuthGuard/SessionService) | |
| missing playback token → 401 | **HTTP** | Yes (controller) | AuthGuard already passed |
| invalid playback token → 401 | **HTTP** | Yes (session verify) | |
| expired playback session → denied | **HTTP** after DB expire | Yes | |
| revoked playback session → denied | **HTTP** after revoke API | Yes | |
| playback session belonging to another user → denied | **HTTP** | Yes | |
| valid student session → allowed | **HTTP** | Yes | Student URLs, no-store |
| unpaid PAID course → denied (session create) | **Create** | Yes (entitlement) | Correct product gate; not HTTP delivery |
| refunded order → delivery denied after session create | **HTTP** after refund | Yes | Post-session entitlement |
| order belonging to another user → denied | **Create** | Yes | |
| order for another course → denied | **Create** | Yes | |
| unpublished lesson → delivery denied | **HTTP** | Yes | 404 via entitlement |
| unpublished course → delivery denied | **HTTP** | Yes | |
| asset no longer approved → delivery denied | **HTTP** | Yes | |
| READY_FOR_REVIEW asset → denied for student | **Create** | Yes | |
| OWNER review routes / student denied | **HTTP** both routes | Yes | Review URLs only |
| assigned INSTRUCTOR review | **HTTP** | Yes | |
| student token against review route | **HTTP** | Yes | |
| unassigned instructor → denied | **Create** | Yes | |
| master, variant, segment, key… | **HTTP** ×4 | Yes | 16-byte key; segment equals fixture ciphertext |
| wrong keyId denied | **HTTP** | Yes | 404 |
| session revoke after playlist… | **HTTP** | Yes | |
| cross-session token mismatch | **HTTP** | Yes | 401 |
| path traversal / arbitrary filenames | **HTTP** | Yes | 400/404 |
| public internal delivery-auth not reintroduced | **HTTP** | Yes | 404 |

**Assessment of Create vs HTTP:** Denials at session creation correctly model the product: without a playback token, delivery cannot be authorized. Counting them as “HTTP delivery denial” would be dishonest; counting them as **authorization coverage** is appropriate. Post-issuance HTTP denials (refund, unpublish, demote, revoke) cover the revalidation requirement.

---

## 5. Storage and key-delivery assessment

| Check | Result |
|-------|--------|
| Real `LocalObjectStorage` | Yes (`app.get(LocalObjectStorage)` instanceof) |
| Temp roots + cleanup | `mkdtemp` + `rm` in `afterAll`; roots restored |
| Path validation | Active (`assertSafeHlsRelativePath` / storage `resolveSafe`) |
| Segment from storage | Body equals written `cipherSeg` |
| Key path | `loadRawKeyBytes` → storage get 16 bytes (file present); authz still required |
| No path/object-key leak in HTTP | Asserted (`tmp` / `courses/.../hls` absent from playlist) |
| Test secret ≠ Production readiness | Documented; not claimed |

---

## 6. Test isolation and repeatability

| Topic | Finding |
|-------|---------|
| Repeat run | **2×** M3 suite: **26/26** then **26/26** — no flake observed |
| Fixture prefix | `m3e2e_${Date.now()}_` |
| Cleanup | Users/sessions/assets/orders/courses/temp roots in `afterAll` |
| Shared DB | Uses ambient `DATABASE_URL` (same pattern as other vod integration tests) |
| Dual Prisma | Fixture `PrismaClient` + Nest `PrismaService` — same DB, not a mock |
| Env restore | VIDEO_*, VOD_CONTENT_KEY_SECRET, NODE_ENV restored |
| Parallel safety | Upserts global `videoSecuritySetting` id `default` — Low contention risk if parallelized with other suites |
| Crash before afterAll | Possible env/DB residue — Low ops hygiene |

---

## 7. Commands and exact results

```text
pnpm exec vitest run src/vod/delivery/vod-delivery.m3-e2e.spec.ts --reporter=verbose
→ Run1: 26 passed (26)
→ Run2: 26 passed (26)

pnpm exec vitest run src/vod/delivery
→ 6 files, 56 passed (56)

pnpm exec vitest run src/vod/session src/vod/entitlement src/vod/storage
→ 5 files, 26 passed (26)

pnpm exec tsc -p tsconfig.json --noEmit
→ exit 0

pnpm run lint
→ stub only: "lint: pending eslint setup" — NOT reported as a real lint pass
```

`vod-delivery.http.spec.ts` (mocked suite): **removed** (`MOCK_HTTP_REMOVED=yes`).

---

## 8. Changed-file and scope assessment

Relative to M3 work (from prior remediation + this audit inspection):

- Added: `vod-delivery.m3-e2e.spec.ts`, `vod-delivery.e2e-module.ts`, SWC vitest plugin deps/config, M3 report  
- Removed: mocked `vod-delivery.http.spec.ts`  
- **No** production authz weakening in delivery/session/entitlement services for tests  
- **No** Phase 8 / `hls.js` / player components found in vod delivery work  
- **No** SpotPlayer removal, lesson migration, `playbackProvider` / `activeVideoAssetId` flips in this M3 task  
- **No** Production migrate/deploy/Nginx apply/MinIO  

Audit itself wrote only this document.

---

## 9. Remaining findings

### L1 — Low — Review segment/key not separately HTTP-exercised

**Where:** Review tests request master playlist only (`m3-e2e.spec.ts` ~737–795).  
**Impact:** Same `VodDeliveryService` + `channel: "review"` path as student for segment/key; URL channel isolation already proven on master. Residual completeness, not a security bypass.  
**Blocks M3?** No.

### L2 — Low — Cookie session branch not HTTP-tested

**Where:** Tests use `X-Session-Token`; AuthGuard also accepts cookie/`Bearer` (`auth.guard.ts` 16–32).  
**Impact:** Header branch of the same guard is proven.  
**Blocks M3?** No.

### L3 — Low — Shared `DATABASE_URL` / global security settings upsert

**Evidence:** Fixture client + Nest PrismaService; `videoSecuritySetting` id `default`.  
**Impact:** Lab misuse against a non-dev DB is operational risk; not an authz mock.  
**Blocks M3?** No for Dev acceptance.

### L4 — Low — Lint script is a stub

**Evidence:** `pnpm run lint` echoes pending ESLint.  
**Impact:** No style gate; unrelated to M3 security authenticity.  
**Blocks M3?** No.

---

## 10. Acceptance recommendation

| PASS criterion | Met? |
|----------------|------|
| Real AuthGuard + SessionService on HTTP path | **Yes** |
| Real VodDeliveryService + entitlement | **Yes** |
| No silent mock/override of security deps | **Yes** |
| Core Student + Review authorization covered | **Yes** |
| Playlist, segment, key over HTTP | **Yes** (student full; review master + channel) |
| Isolation/cleanup reliable | **Yes** (with Low shared-DB note) |
| No Critical/High | **Yes** |

**Recommendation:** Accept M3 as satisfying the Development HTTP E2E residual from Phase 7 conditional acceptance.

**Explicit:**

- Do **not** start Phase 8 under this audit.  
- Do **not** begin Production hardening / M2–M6 under this audit.  
- Do **not** alter `DX_VOD_PHASE7_OWNER_DECISION.md` from this task.  
- Await a **separate OWNER decision**.

**STOP.**
