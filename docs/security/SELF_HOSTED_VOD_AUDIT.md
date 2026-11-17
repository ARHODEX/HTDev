# Self-hosted VOD — Phase 1 repository audit & threat model

**Date:** 2026-11-16  
**Scope:** DXCode monorepo (`apps/web`, `apps/api`, `apps/worker`, `packages/database`, `deploy/nginx`, compose)  
**Constraint:** No production migrate/deploy; no DB reset; preserve SpotPlayer + Instructor Studio/ledger.

---

## 1. Existing architecture

| Layer | Stack | Notes |
|-------|--------|--------|
| Web | Next 15 App Router, RTL, Disinab | BFF `/api/*` proxies to Nest; session cookie `zharfa_session` |
| API | NestJS | Modules: identity, catalog, commerce, spotplayer, tickets, admin, instructor, notifications, security |
| Worker | BullMQ + Redis | Queue `zharfa-jobs`; only `health-ping` + `access-provisioning` (SpotPlayer) |
| DB | Prisma + Postgres | Additive migrations; known **dev drift** on `cms_brand_dxcode` (do not reset) |
| Cache/queue | Redis (compose) | Used for auth rate limit + SpotPlayer provisioning |
| Object storage | MinIO in `docker-compose.yml` | **Present but unused** by lesson/media code today |
| Edge | `deploy/nginx/*` | TLS, rate limits, proxy to web:3000 / api:4000; `client_max_body_size 8m` (too small for large masters) |

### Roles & auth (verified)

- `UserRole`: `STUDENT | OWNER | INSTRUCTOR` (schema + Instructor Studio).
- Auth: phone OTP → opaque session (SHA-256 in DB); same cookie for all roles.
- Gates: `AuthGuard`, `OwnerGuard` (404 obfuscation), `InstructorGuard` (active `InstructorProfile`), web `requireOwner` / `requireInstructor`.
- No separate instructor auth — constraint satisfied.

### Courses / lessons / playback today

- `Lesson.videoAsset` / `previewAsset`: **public URL paths** like `/media/lessons/{uuid}.mp4`.
- Storage: `apps/web/lib/media-storage.ts` → `MEDIA_UPLOAD_DIR` or `apps/web/public/media`.
- Delivery: `apps/web/app/media/[...asset]/route.ts` — **no auth**, `Cache-Control: public, max-age=31536000, immutable`, Range support.
- Upload: OWNER-only `POST /api/admin/uploads/lesson-video` (MIME magic + 150MB cap); UUID filenames (good).
- Catalog: FREE courses expose `videoAsset` in API JSON when not SpotPlayer-protected; syllabus plays with native `<video src={url}>` if `authed` — **auth is UI-only; URL remains guessable/public**.
- PAID + SpotPlayer mapping: non-preview lesson `videoAsset` hidden from public DTO; delivery via SpotPlayer license (external).
- `Lesson.reviewStatus` exists (default `PUBLISHED`); instructor draft/submit + OWNER review APIs exist; **no private processing pipeline**.

### SpotPlayer (must preserve)

- Course-level mapping + license rows; worker queue `zharfa-jobs` / job `access-provisioning` (concurrency default 1).
- Credentials: env and/or AES-GCM DB (`credential-crypto.ts`); responses masked.
- Free access: `POST /spotplayer/access/free` still enqueues SpotPlayer even when on-site FREE playback uses public `/media` (operational mismatch; seed may remove free mappings → worker noise).
- Dual processor risk: API `processProvisioning` mirrors worker — keep SpotPlayer paths untouched during VOD work.

### Instructor Studio / ledger (must not break)

- `InstructorModule` wired in `AppModule` (admin + studio + content controllers registered).
- Finance: `creditFromPaidOrder` / `reverseForRefund` / withdrawal reserve; hooked from commerce + admin order status.
- Admin UI: `/admin/instructors`, session review queue; Studio: `/instructor` shell (overview/courses/wallet).
- Verified gaps (from deep audit — do not “fix” by rewriting ledger):
  - No instructor-scoped private upload BFF/UI; content APIs accept arbitrary `videoAsset` strings (weaker than admin `cleanVideoAsset`).
  - No `InstructorBankAccount` create API → studio withdrawals cannot complete end-to-end.
  - `settlementDays > 0` has no pending→available worker (migration default is `0`).
  - Web `requireInstructor` checks role only (not profile `ACTIVE`); middleware does not gate `/instructor` (API still 404s suspended).
  - Lesson review: `UNDER_REVIEW` / `APPROVED` enums unused (approve jumps to `PUBLISHED`).
  - `TicketAuthorRole.INSTRUCTOR` unused at runtime.

### Reusable security patterns (good to extend)

- Ticket attachments: private root (`TICKET_ATTACHMENT_ROOT`), opaque keys, magic bytes, auth download, nosniff — **best in-repo model for private media**.
- Session hashing, Owner/Instructor 404 obfuscation, CSRF Origin checks on auth BFF.
- Existing threat model: `docs/security/THREAT_MODEL.md` (explicitly out-of-scope: custom video DRM).

---

## 2. Existing reusable components

| Component | Path | Reuse plan |
|-----------|------|------------|
| Private disk + auth download | `apps/api/src/tickets/attachment-storage.ts`, rules/scan | Pattern for master/HLS private roots |
| Credential crypto | `apps/api/src/spotplayer/credential-crypto.ts` | Content-key wrapping at rest |
| BullMQ worker | `apps/worker` | New job names: `video-transcode`, etc. |
| MinIO (optional) | compose service | Optional private origin later; not required for v1 if private disk OK |
| InstructorGuard / CourseInstructor | `apps/api/src/instructor/*` | Enforce upload ownership |
| Lesson review fields | schema + content service | Map onto VideoAsset lifecycle without flipping published lessons |
| AuditService | `apps/api/src/admin/audit.service.ts` | Security Center audit trail |
| Nginx deploy pack | `deploy/nginx` | Extend with `secure_link` / internal media location |
| Disinab admin shell | admin + instructor UI | Video Security Center + studio upload UX |

---

## 3. Security weaknesses (current)

1. **Critical — public lesson masters:** Anyone with the UUID URL can download `/media/lessons/*` without session (immutable CDN-style cache headers worsen leakage).
2. **Critical — FREE “protection” is UI gate only:** Catalog returns `videoAsset` URLs; login check is client-side in syllabus.
3. **High — no playback authorization service:** No signed short-lived tokens, no session concurrency, no key endpoint.
4. **High — no encryption/packaging:** Progressive MP4/WebM only; no HLS AES packaging.
5. **Medium — instructor uploads:** Can only reuse OWNER upload or paste public URLs; IDOR risk if asset paths are enumerable across instructors.
6. **Medium — nginx `client_max_body_size 8m`:** Blocks large masters at edge unless raised for a dedicated upload path.
7. **Medium — processing on web process:** Uploads land in Next runtime disk; no isolated worker CPU budget.
8. **Honest residual:** SpotPlayer is external; browser DevTools can always capture decrypted media for any browser-playable stream (including HLS AES-128).
9. **Medium — FREE ZIP download:** `apps/web/app/api/courses/[slug]/download/route.ts` resolves under `public/` only — breaks when `MEDIA_UPLOAD_DIR` is used in prod.
10. **Low — S3/MinIO unused:** `.env.example` `S3_*` and compose MinIO are not wired in TypeScript; prod uses filesystem `MEDIA_UPLOAD_DIR`.

**Not DRM:** right-click disable / hiding URL / CORS / JS obfuscation are not controls we will claim.

---

## 4. Missing components (target)

A. Private media origin (masters + renditions outside web root)  
B. `VideoAsset` lifecycle + versions + processing jobs  
C. FFmpeg ABR + HLS (encrypted) packaging worker  
D. Key management service (wrap keys at rest; authz before key deliver)  
E. Playback authorize + session store + concurrency (default 2)  
F. Nginx (or app) authorized segment delivery — prefer **not** streaming every byte through Nest  
G. Secure player (e.g. Shaka) + moving visible watermark  
H. Instructor private upload + Studio status UI  
I. OWNER Video Security Center  
J. Lesson `playbackProvider`: `SPOTPLAYER | DX_VOD` for coexistence  
K. Security/integration tests listed in the brief  

---

## 5. Database changes required (additive only)

Proposed new enums/models (names adaptable):

- `VideoPlaybackProvider` on `Lesson`: `SPOTPLAYER | SITE_PROGRESSIVE | DX_VOD` (keep existing SpotPlayer lessons untouched; default existing rows to current behavior).
- `VideoAsset` + `VideoAssetVersion` + `VideoRendition` + `VideoProcessingJob`
- `VideoContentKey` (wrapped key material; never plaintext in logs)
- `PlaybackSession` + `PlaybackAuthorizationEvent` / audit
- `VideoSecuritySetting` singleton (max concurrent sessions, token TTL, watermark config)
- Optional: `VideoWatermarkVariant` for A/B prototype metadata

**No rewrite of historical migrations. No reset for `cms_brand_dxcode` drift.**

---

## 6. Infrastructure requirements

| Need | Recommendation |
|------|----------------|
| CPU | Dedicated worker process for FFmpeg; configurable concurrency (start `1`) |
| Disk | Separate volumes: `VIDEO_MASTER_ROOT`, `VIDEO_PACKAGE_ROOT`, `VIDEO_KEY_ROOT` (keys never under public/nginx root) |
| RAM | Transcode 1080p ≈ 2–4 GB headroom per concurrent job |
| Network | Self-hosted ABR without CDN → origin bandwidth is the bottleneck; report honestly |
| Nginx | Dedicated `/vod/` location with `secure_link` or auth_request to API; raise body size only on upload location |
| FFmpeg | System package or worker image; not bundled in Next |
| MinIO | Optional later; v1 private filesystem mirrors ticket attachments |

Single small VPS **cannot** assume unlimited concurrent 1080p encodes + all student ABR traffic.

---

## 7. Migration risks

| Risk | Mitigation |
|------|------------|
| Flipping published lessons to pending | Default `reviewStatus` already `PUBLISHED`; new assets only |
| Breaking SpotPlayer | Explicit `playbackProvider`; never delete SpotPlayer tables/creds |
| Public URL breakage | Dual-read: old `/media/lessons` progressive marked legacy; new lessons use DX_VOD |
| Dev migrate drift | Additive SQL only; `db execute` / new migration folder; **no reset** |
| Instructor ledger regressions | Do not touch finance services in VOD work |
| Cache of leaked public MP4s | New assets never public; old URLs need OWNER-driven cutover |

---

## 8. Implementation sequence

1. Audit + threat model (**this doc**) → **approval gate**  
2. Additive Prisma models + settings  
3. Private upload API (instructor + owner) + validation  
4. Worker FFmpeg → multi-bitrate HLS (+ AES-128 packaging)  
5. Key service + authz  
6. Playback sessions + signed tokens  
7. Player + visible watermark  
8. Studio UX  
9. Video Security Center  
10. Security tests  
11. Docs / runbook / final report  

---

## Encryption honesty (preview of Phase 5 docs)

| Topic | Position |
|-------|----------|
| HLS AES-128 | Encrypts segments; **browser player obtains key via authorized HTTPS** → DevTools/network can capture key + segments → reconstructible |
| SAMPLE-AES / CMAF | Still browser-decryptable without Widevine/FairPlay CDM |
| What we prevent | Hotlink of masters, anonymous bulk download of clear progressive files, unauthorized users without entitlement, casual URL sharing without short-lived tokens |
| What we do **not** prevent | Screen recording, camcord, determined client-side dump after authorized play, colluding users |
| Visible watermark | Deterrence / soft attribution aid — **not** robust forensic watermarking |

---

## Deep-audit cross-checks

Additional read-only passes confirmed the same baseline (SpotPlayer + public progressive media + Instructor Studio wiring/gaps). Sources folded in:

- Media/SpotPlayer/storage deep audit
- Auth/entitlements/Instructor Studio deep audit
- Schema/migrations/worker/deploy deep audit

No code was changed by those passes. This document remains the Phase 1 gate.

---

## Approval gate (required before Phase 2+)

Implementation will **not** start until OWNER confirms:

1. **Private disk roots** for v1 (vs enabling MinIO as origin now).  
2. **HLS AES-128** as the self-hosted crypto choice (not Widevine).  
3. **Nginx `secure_link` / auth_request** design for segment delivery (docs + sample conf only locally; no prod reload).  
4. **Legacy public `/media/lessons`**: leave reachable until per-lesson cutover vs block new uploads only.  
5. **Worker concurrency default = 1** and no automatic re-encode of all historical SpotPlayer content.

After approval, Phase 2 creates an **additive** migration only and proceeds through the phases with tests/typecheck evidence.
