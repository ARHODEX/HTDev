# Wave 13 Checkpoint — Authenticated Visual Acceptance & Operational UX

**Branch / worktree:** `feat/admin-v2-wave-13-visual-acceptance`  
**Path:** `/Users/dn/Desktop/htdev-admin-v2-wave-13-visual-acceptance`  
**Baseline:** `169376c` (Wave 12 tip)  
**QA DB:** `zharfa_wave13_test`  
**Ports:** Web `:3031` · API `:4031`

## 1. Git / environment

| Item | Status |
| --- | --- |
| Isolated worktree from `169376c` | PASS |
| Prior worktrees preserved | PASS |
| Disposable DB migrated through `admin_rbac_v1` | PASS |
| Processes served from Wave 13 tree on 3031/4031 | PASS (verified while running) |

## 2. RBAC bootstrap safety

Idempotent script: `scripts/wave13-rbac-bootstrap.ts`

| Check | Result |
| --- | --- |
| Permission catalog seeded (71 keys) | PASS |
| System role templates created (5) without overwriting edits | PASS |
| STAFF fixtures explicit memberships | PASS |
| No auto-promotion to OWNER | PASS |
| OWNER works before RBAC flag | PASS (API) |
| Empty membership → self permissions OK, data DENY | PASS (`/admin/me/permissions` 200, `/admin/courses` 403) |
| `ADMIN_RBAC_V1` not enabled by bootstrap | PASS |

Templates: `support_readonly`, `support_agent`, `content_manager`, `finance_manager`, `video_ops`.

## 3. Authenticated acceptance

### API (legitimate OTP + HttpOnly/session token headers)

| Principal | Flag | Result |
| --- | --- | --- |
| OWNER `09120000000` | off & on | Admin routes 200 |
| Finance `09120001002` | on | orders/transactions 200; articles/settings/security/staff **403** |
| Content `09120001001` | on | articles/courses 200; orders/settings **403** |
| Empty STAFF `09120001005` | on | me/permissions 200; courses **403** |

OTP values and session tokens were **not** written into docs.

### Browser visual (Cursor IDE browser)

**OPEN / blocked:** IDE browser tabs cannot reach host `localhost:3031` (`chrome-error://chromewebdata/`). No authenticated screenshots are claimed.

Manual procedure: `WAVE_13_MANUAL_QA.md` (normal browser on host).

## 4. UX / a11y fixes shipped

| Fix | Notes |
| --- | --- |
| Staff create by **phone** or userId | Segmented control; no raw-ID-only UX |
| System role template pack | Content/finance/support/video (+ readonly) |
| Roles seed CTA copy | Idempotent multi-template seed |
| Access-denied `not-found` | Premium header + dashboard/account links |
| `AdminPageHeader` `titleId` | aria-labelledby for staff/roles |
| RBAC CSS | Segmented pills, action wrap, mobile grid, audit list, matrix overflow |

## 5. Deferred (unchanged)

SpotPlayer provider revoke · gateway money refund · GA4/GSC · Google OAuth callback · mass VOD migration.

## 6. Verification

| Suite | Result |
| --- | --- |
| API RBAC + coverage (wave13 DB) | **221 PASS** |
| Web admin-rbac / proxy | **19 PASS** |
| API/Web/Worker typecheck | PASS |
| Web production build | PASS (see build log) |
| Authenticated screenshots | **Not executed** (browser localhost isolation) |

## 7. GO / NO-GO

| Decision | Status |
| --- | --- |
| Staging (after host browser sign-off) | **CONDITIONAL GO** |
| Production | **NO-GO** |
| Push / deploy | Not authorized |

## Defect register

See `WAVE_13_DEFECT_REGISTER.md`.
