# DXCode Admin V2 — Implementation Readiness Review

| Field | Value |
|-------|--------|
| Date | 2026-11-17 |
| Scope | Pre-implementation validation (Tasks 1–5) |
| Code changes | **None** (documentation only) |
| Migrations / financial calls / stash / reset | **Not performed** |
| Branch inspected | `main` @ `d9d9419` |

Upstream: `ADMIN_PANEL_AUDIT_REPORT.md`, `docs/admin-v2/01`–`12`.

---

## 1. Git Safety

### 1.1 Working tree snapshot

| Category | Count (approx.) |
|----------|----------------:|
| Modified tracked (`M`) | 114 |
| Deleted tracked (`D`) | 13 |
| Untracked (`??`) | 150 |
| **Total dirty paths** | **~277** |

Blueprint paths are **untracked only**:

- `?? ADMIN_PANEL_AUDIT_REPORT.md`
- `?? docs/admin-v2/` (13 files including this review)

**No Blueprint files are mixed into tracked production paths.** They can be copied or committed independently without rewriting existing WIP.

### 1.2 Classification of dirty work (high level)

| Bucket | Examples | Relation to Admin V2 |
|--------|----------|----------------------|
| **A. Blueprint / audit docs** | `docs/admin-v2/*`, `ADMIN_PANEL_AUDIT_REPORT.md` | Direct input for V2 — preserve |
| **B. Prior settings center** | `apps/api/src/system-config/**`, `apps/web/app/admin/settings/**` | Reusable for Settings IA; not Wave A |
| **C. VOD / instructor / analytics WIP** | `apps/api/src/vod/**`, `instructor/**`, `analytics/**`, related web routes | Platform foundation V2 consumes; large unfinished surface |
| **D. Identity OTP migration** | deleted password DTOs; OTP routes | Unrelated to Admin V2 UI; high risk if lost |
| **E. Commerce / spotplayer / tickets edits** | modified services/controllers | Overlaps refund/SpotPlayer — **do not discard** |
| **F. Design / globals / branding** | `globals.css`, `disinab.tsx`, fonts | Relevant to Premium UI later |
| **G. Infra / env examples / lockfile** | `.env.example`, `docker-compose.prod.yml`, `pnpm-lock.yaml` | Shared; treat carefully |

**Admin V2 “pure” artifacts today = bucket A only.** Everything else is pre-existing WIP and must be treated as **sacred until the OWNER decides** how to branch/commit it.

### 1.3 Safe Git strategy (recommended)

**Do not:** `git reset --hard`, `git clean -fd`, `git stash` without explicit OWNER approval, force-push, or rewrite `main` history.

**Preferred: linked worktree from a clean base + selective copy of docs**

```text
1) OWNER decides: commit / stash / leave WIP on main (human decision).
2) From a clean commit (e.g. origin/main or an agreed WIP commit):
     git fetch
     git worktree add ../htdev-admin-v2 -b feat/admin-v2-wave-a origin/main
3) Copy ONLY blueprint docs into the worktree (no wholesale checkout of dirty main):
     rsync -a docs/admin-v2/ ../htdev-admin-v2/docs/admin-v2/
     cp ADMIN_PANEL_AUDIT_REPORT.md ../htdev-admin-v2/
4) Develop Wave A only inside ../htdev-admin-v2.
5) Keep current /Users/dn/Desktop/htdev untouched for other WIP.
```

**If Wave A must build on current dirty main (because refund code paths already diverge):**

```text
1) OWNER explicitly commits WIP on a branch (e.g. wip/platform-nov17) — human commits.
2) Branch feat/admin-v2-wave-a FROM that commit.
3) Still use a worktree for isolation.
```

**Transfer inventory before any move:** produce `git status --short` dump + `git diff --stat` archived by OWNER. This agent will not auto-transfer uncommitted code.

### 1.4 Guarantee

This review **did not** delete, stash, reset, or rewrite any working-tree files. Blueprint remains additive documentation under `docs/admin-v2/`.

---

## 2. Refund Architecture Validation

### 2.1 Current end-to-end (code evidence)

| Step | Current behavior | Evidence |
|------|------------------|----------|
| Request vs confirm | **No separate request entity** — admin `updateOrderStatus` can set `REFUNDED` directly from `PAID` | `order-status.ts` (`PAID → REFUNDED` only); `admin.service.ts` |
| Financial gateway reverse | **Not implemented** — audit metadata explicitly says so | `admin.service.ts` ~1670–1671; `instructor-finance.service.ts` header comment |
| Ledger | `reverseForRefund(orderId)` creates compensating `REFUND` ledger entry; idempotent via `refund:orderId` | `instructor-finance.service.ts` ~201+ |
| Enrollment | **Not deleted / not revoked** on refund | refund path only calls finance reverse |
| SpotPlayer license | **No revoke call** on refund | adapter = create only |
| Historical rows | Order/Payment retained (status change only) | schema + transitions |

### 2.2 Playback after REFUNDED — critical defect vs product policy

`PlaybackAuthzService.assertEntitled` for non-FREE courses:

1. Allow if **any** `Order` with `status=PAID` for user+course  
2. Else allow if **Enrollment** exists  
3. Else deny  

Evidence: `apps/api/src/catalog/playback-authz.service.ts` ~290–304.

**Implication:** Setting Order → `REFUNDED` alone is **insufficient**. Leftover Enrollment (created at pay time via `enrollment.upsert` in `commerce.service` / admin confirm) **continues to grant access**.

VOD integration tests that only flip Order to `REFUNDED` without removing Enrollment do **not** prove policy compliance for the storefront entitlement path above.

### 2.3 Order ↔ Enrollment ↔ License cardinality

| Relation | Constraint | Access implication |
|----------|------------|--------------------|
| Enrollment | `@@unique([userId, courseId])` | At most one enrollment row |
| SpotPlayerLicense | `@@unique([userId, courseId])` | One license axis per user/course |
| Order | **No** unique(userId, courseId) | Multiple orders possible over time |

**Independent access sources on a paid course today:**

1. Any remaining `PAID` order  
2. Enrollment row (from prior paid or free grant path)  
3. External SpotPlayer license key (outside DX entitlement; student may keep using SpotPlayer app until provider-side restriction)

Refund confirm must neutralize **all three** according to product policy, without deleting historical Order/Payment rows.

### 2.4 Proposed target model (design only — not implemented)

```text
PAID
  → (optional) REFUND_REQUESTED   [new soft state or side table]
  → REFUND_CONFIRMED              [permission: orders.refund]
  → transaction:
       - Order.status = REFUNDED          (keep row)
       - Payment rows unchanged history
       - Enrollment delete OR revokedAt   (recommend soft flag if audit needed)
       - SpotPlayerLicense.status → REVOKE_PENDING / REVOKED_LOCAL / REVOKE_FAILED
       - reverseForRefund (existing)
       - revoke active PlaybackSessions for user+course
  → async job: provider-side restriction attempt + reconcile
  → UI: never “success fully revoked” unless provider step succeeded or N/A documented
```

**Rollback safety:** Feature flag `ADMIN_REFUND_REVOKE_V1`. If rolled back, do not auto-recreate Enrollment. Manual restore only.

### 2.5 Idempotency / retry / reconcile

| Concern | Design requirement |
|---------|-------------------|
| Double confirm | Second confirm no-ops if already REFUNDED + revoke terminal |
| Partial failure | Order may be REFUNDED while license `REVOKE_FAILED` — **visible** in Alerts + order detail |
| Retry | BullMQ job keyed by `licenseId` / `orderId` |
| Re-purchase later | New PAID order may upsert Enrollment again — allowed; must not revive revoked license without new provision |

### 2.6 Ledger / settlements

- Keep compensating ledger; do not delete earnings history.  
- Withdrawals already paid are **out of band** — finance ops decision (open decision D-REFUND-1).  
- Gateway money reverse remains manual unless separately implemented.

### 2.7 Refund risk summary

| Risk | Severity | Status |
|------|----------|--------|
| Enrollment keeps access after REFUNDED | **Blocker for Wave A policy** | Confirmed in code |
| SpotPlayer key remains usable externally | High | No auto-revoke in code; API limited (Task 3) |
| Multiple PAID orders | Medium | Must revoke access only when **no other PAID** remains |
| Fake success toast | Process risk | Forbidden by V2 rules |
| Data deletion of orders | Must not happen | Design forbids |

---

## 3. SpotPlayer Capability Verification

### 3.1 In-repo implementation

| Capability | In code? | Notes |
|------------|----------|-------|
| Create license | **Yes** | `POST https://panel.spotplayer.ir/license/edit/` via `SpotPlayerHttpAdapter.createLicense` |
| Edit license | **No client** | Not implemented in adapter interface |
| Revoke / disable license | **No** | — |
| Remove course access | **No** | — |
| Retrieve license status | **No remote GET** | Local DB status only (`PENDING…SUCCEEDED/FAILED`) |
| Device revoke | **No** | — |

Adapter contract (`spotplayer.types.ts`): only `createLicense`.

Official docs referenced in code: https://spotplayer.ir/help/api

### 3.2 Official public documentation (fetched 2026-11-17)

Source: https://spotplayer.ir/help/api and https://spotplayer.ir/help/license (+ Postman collection summary).

| Capability | Documented? | How | Confidence for automation |
|------------|-------------|-----|---------------------------|
| **Create License** | **Yes** | `POST /license/edit/` + `$API` + `$LEVEL: -1`; requires course, name, watermark.texts | **Confirmed** — matches our adapter |
| **Edit License** | **Yes** | `POST /license/edit/$LID`; fields: `name`, `data.limit`, `device` counts | **Confirmed docs**; **not in our code** |
| **Revoke entire license via API** | **Not found** in official API help page | — | **Not confirmed** |
| **Disable by editing devices to 0** | **Plausible but unproven** as full revoke | Edit allows `device.p0…p6` | **Hypothesis only** — must not ship as “revoked” without Dev proof |
| **Limit videos via `data.limit`** | **Yes** | Edit `data.limit` | Soft restriction of content range — **not** equivalent to full license kill |
| **Device revoke** | **Yes in panel UI docs** | Manual «لغو» per device; takes effect on next player contact | **Manual**; not an API procedure in help/api |
| **Retrieve license status API** | **Not documented** on help/api page reviewed | — | **Not confirmed** |
| Account entitlement to edit/revoke | **Unknown** | Would require dashboard inspection / non-mutating probe with OWNER permission | **Not verified this session** (no live mutating calls; no credential use) |

### 3.3 Honest operational strategy (required)

Until a Dev sandbox proves that `POST /license/edit/$LID` with e.g. all `device` = 0 (and/or emptied limits) **actually stops playback for already-activated devices**:

1. **In-app:** revoke Enrollment + deny entitlement + mark license `REVOKED_LOCAL` / `PROVIDER_REVOKE_REQUIRED`.  
2. **Provider:** enqueue `PROVIDER_RESTRICT_ATTEMPTED` if edit-disable spike succeeds; else  
3. **Manual Reconciliation:** Admin alert + checklist (open SpotPlayer panel, revoke devices / disable license manually) + store operator note.  
4. **UI copy:**  
   - Success local access cut: «دسترسی داخل DXCode قطع شد»  
   - Provider pending: «ابطال سمت اسپات‌پلیر در انتظار اقدام / تأیید»  
   - **Never:** «لایسنس اسپات‌پلیر ابطال شد» without provider confirmation.

### 3.4 Recommended pre-Wave-A spike (non-prod, OWNER-approved)

On **test license only**:

1. Create test license (existing path).  
2. Attempt edit `$LID` with `device` all zeros.  
3. Observe player behavior on a test device.  
4. Document result in `docs/admin-v2/spotplayer-revoke-spike.md`.  

**This spike is a blocker for claiming automatic SpotPlayer revoke in Wave A.** Wave A can still ship **local access revocation** + manual reconcile without the spike, if product accepts that split.

---

## 4. RBAC Migration Readiness

### 4.1 OwnerGuard / OWNER checks (API)

Class or route-level `OwnerGuard` (non-exhaustive but representative):

- `admin.controller.ts` (entire `/admin`)
- `system-config.controller.ts`
- `integrations` / `seo` / `security` / `google-connect`
- `instructor-admin.controller.ts`
- `instructor-content` admin session routes
- `vod-ops.controller.ts`, `vod-migration.controller.ts`
- `video-processing.controller.ts` (owner routes)
- `spotplayer.controller.ts` admin routes
- `tickets.controller.ts` admin list/get/reply/status
- `analytics.controller.ts` realtime/traffic
- `content-automation.controller.ts` owner routes
- `commerce.controller.ts` `/commerce/admin/gateways`

Additional inline `UserRole.OWNER` bypasses in VOD entitlement/session/progress and tickets.

### 4.2 Next.js / BFF

- `apps/web/app/admin/layout.tsx` → `requireOwner()`  
- `middleware.ts` hidden admin + owner marker  
- Most `app/api/admin/**` via `proxyAdminJson` (maps 401/403 → 404)  
- SpotPlayer/tickets admin BFF still use **401** in places (obfuscation inconsistency)

### 4.3 Prisma changes (design — not applied)

Additive only:

- `AdminPermission`, `AdminRole`, `AdminRolePermission`, `AdminStaffMembership`  
- Optional: `Enrollment.revokedAt` **or** access grant table (prefer explicit revoke flag over hard delete for audit)  
- Extend `SpotPlayerLicenseStatus` with revoke/reconcile states **or** side table `LicenseRevokeAttempt`

### 4.4 OWNER → Super Admin

1. Seed all permissions.  
2. System role `super_admin`.  
3. For each `User.role=OWNER`, create membership.  
4. Dual gate: `OWNER || hasPermission(x)` while `ADMIN_RBAC_V1` rolling out.  
5. Never auto-promote STUDENT/INSTRUCTOR.

### 4.5 Prevent accidental privilege escalation

- Invites require `roles.manage` / `staff.write`  
- Cannot remove last Super Admin  
- PermissionGuard default deny  
- Audit every membership change  
- Tests for vertical privilege (finance cannot publish, etc.)

### 4.6 Permission matrix tests (minimum)

- OWNER retains `/admin` during dual-mode  
- Staff without `orders.refund` → 404/deny on refund confirm  
- Staff with `tickets.reply` only → cannot PATCH gateways  
- Student → 404 admin  
- Flag off → OwnerGuard-only behavior restored  

**RBAC implementation not started** (per instructions).

---

## 5. Premium UI Readiness

### 5.1 Reusable today

| Asset | Reuse mode |
|-------|------------|
| `--zharfa-*` / `--dx-*` tokens | Keep — brand lock |
| IRANSans / Orbitron / Plus Jakarta | Keep |
| `@zharfa/ui` Button, Field, Badge, Notice, Dialog | Extend, don’t fork |
| `admin-shell.tsx`, `admin-nav.ts`, workspace tabs | Evolve into DS shell |
| Charts on dashboard / revenue | Restyle, keep data hooks |
| `lib/admin.ts` fetchers | Keep contracts |

### 5.2 Missing DS primitives (build before/with prototype)

DataTable, FilterBar, PageHeader, Breadcrumb, KpiStat, ConfirmDialog patterns, Toast, Skeleton/Empty/Error/PermissionDenied, VideoReviewPanel, Bulk toolbar.

### 5.3 Visual sample specs (six surfaces)

Detailed page specs already in `05-page-specifications.md`. Readiness notes:

| Surface | Spec status | Preview note |
|---------|-------------|--------------|
| Admin Shell & Nav | IA in `03` + DS in `04` | Ready to mock in preview route |
| Dashboard | P-01 in `05` | Needs real Dev KPI screenshots |
| Courses DataTable | P-02 | Pagination must bind existing API `page` |
| Order Details & Refund | P-04 + this review §2 | **Blocked on policy honesty for SpotPlayer** |
| Instructor Review | P-05 | Ready for UI prototype |
| Roles & Permissions | P-06 | UI can be prototyped with mock matrix **labeled DEMO** only in preview |

### 5.4 Safe interactive preview plan

After approval, **OWNER-only** `/admin-v2-preview/*` on a feature branch/worktree:

- Same tokens; may call **read-only** APIs  
- Refund confirms **disabled** or pointed at Dev flag  
- DEMO banners if any structural mock used  
- **Not** mounted in production compose without flag  

No preview routes created in this review.

---

## 6. Files / modules impacted (Wave A forecast)

| Area | Likely touch (future) |
|------|------------------------|
| Refund orchestration | `admin.service.ts`, possibly new `refund.service.ts` |
| Entitlement | `playback-authz.service.ts`, `vod-entitlement.service.ts`, progressive authz |
| SpotPlayer | `spotplayer.adapter.ts`, `spotplayer.types.ts`, `spotplayer.service.ts`, worker |
| Finance | `instructor-finance.service.ts` (keep reverse) |
| Schema | Enrollment revoke field / license revoke states (additive) |
| Admin UI | `orders/[id]`, order actions form |
| Tests | entitlement after refund; finance idempotency; adapter edit spike |
| Docs | this file + spike result |

---

## 7. Essential tests (before calling Wave A done)

1. PAID → refund confirm → **no** PlaybackAuthz for student (Enrollment gone/revoked; no other PAID).  
2. Second PAID order still grants access when first refunded.  
3. `reverseForRefund` idempotent.  
4. License row moves to revoke/reconcile state; UI shows failure if provider step fails.  
5. Order/Payment rows still queryable historically.  
6. No success string claiming provider revoke without confirmation.  
7. Flag-off rollback does not re-open deleted enrollments automatically.

---

## 8. Rollback conditions

| Mechanism | Behavior |
|-----------|----------|
| `ADMIN_REFUND_REVOKE_V1=false` | Old status+ledger-only path (known insecure vs policy — temporary) |
| DB | Additive columns/tables only; no drop of orders |
| SpotPlayer | No destructive mass edit in prod without runbook |
| Git | Wave A lives on `feat/admin-v2-wave-a` worktree; main WIP untouched |

---

## 9. Blockers to starting development

| ID | Blocker | Must clear how? | Blocks full Wave A? |
|----|---------|-----------------|---------------------|
| **B1** | Dirty `main` (~277 paths) — unsafe to code mixed | OWNER chooses commit/worktree strategy (§1) | **Yes for any coding on this tree** |
| **B2** | Product acceptance of **local revoke first** vs waiting for SpotPlayer proof | Written decision | Soft: can start local-only Wave A |
| **B3** | SpotPlayer automatic revoke **not confirmed** by docs/code | Optional Dev spike (§3.4) | Blocks **provider-auto-revoke** claim only |
| **B4** | Enrollment leftover access gap | In scope of Wave A design — not a “wait”, but must be in first PR | Must be in Wave A |
| **B5** | Live account capability unknown | Dashboard review by OWNER; no unsolicited API writes | Blocks assuming edit-disable works |

**Non-blockers:** RBAC (Wave B), Premium shell (Wave C), preview route creation.

---

## 10. Decision: first PR

**Recommended first PR (after B1 cleared):**

> `feat(admin-v2): Wave A — refund local access revocation (flagged)`

Scope:

1. On refund confirm: revoke/delete Enrollment when no other `PAID` order exists.  
2. Revoke related playback sessions.  
3. Mark SpotPlayerLicense `PROVIDER_REVOKE_REQUIRED` / attempt edit-disable **only if spike passed**; else manual reconcile status.  
4. Keep ledger `reverseForRefund`.  
5. Admin order UI: honest status chips + no fake provider success.  
6. Tests for entitlement.  
7. Feature flag + runbook.

**Do not** combine with RBAC or full Premium shell in the same PR.

---

## 11. Go / No-Go

### Is the project ready to start Wave A?

### **NO-GO for coding on the current dirty `main` checkout.**

**Primary blocker:** Git safety (B1). Starting implementation amid ~277 unclean paths risks losing unrelated WIP or mixing Admin V2 with OTP/VOD/instructor unfinished work.

### Conditional GO (recommended)

Wave A may start **when all of the following are true:**

1. OWNER approves worktree/branch isolation (§1.3) and WIP is preserved.  
2. OWNER accepts refund v1 scope: **local access cut mandatory**; SpotPlayer side = reconcile/manual unless spike proves edit-disable.  
3. First PR limited to flagged refund revocation + tests (no RBAC/UI redesign).

### Ready for documentation / planning?

**YES** — Blueprint + this readiness review are sufficient to plan Wave A.

---

## 12. Appendix — SpotPlayer verdict table (strict)

| Claim | Verdict |
|-------|---------|
| We can Create License via API | **TRUE** (docs + code) |
| We can Edit License via API (name/limit/device) | **TRUE in docs / FALSE in our code** |
| We can fully Revoke License via documented API | **NOT PROVEN** |
| Device revoke via API | **NOT PROVEN** (panel UI documented) |
| Retrieve remote license status via API | **NOT PROVEN** |
| Current SpotPlayer account can edit/revoke | **UNKNOWN** (not probed) |

---

*End of Implementation Readiness Review. No operational code, migrations, or Git mutations were performed.*
