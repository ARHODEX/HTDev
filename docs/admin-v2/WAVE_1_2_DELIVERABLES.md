# DXCode Control — Wave 1 Validation & Wave 2 Course Operations

Worktree: `/Users/dn/Desktop/htdev-admin-v2-wave-1`  
Branch: `feat/admin-v2-wave-1`  
Primary checkout `/Users/dn/Desktop/htdev` left on `wip/platform-2026-11-18` (untouched).

---

## 1. Wave 1 commit SHA

`8cf03fe52d2ecc0ead3ace9efed1afe56069e921`  
Message: `feat(admin): Wave 1 premium Control shell and real dashboard`  
Local only — **not pushed**.

Wave 2 Course Operations changes remain **uncommitted** on the same branch (working tree dirty after Wave 1).

---

## 2. Runtime validation results

| Check | Result |
| --- | --- |
| OWNER `/admin` Command Center | **PASS** — real KPIs (e.g. paid revenue ۲۶٫۱۹M, 12 paid orders, 15 published courses) |
| Signal Rail | **PASS** — live badges (tickets 4, orders 2, SpotPlayer 1, session reviews 0, VOD 1) |
| Unavailable metrics disclosure | **PASS** — DAU/WAU/MAU / GA4 callout + refund entitlement gap tracked in copy |
| Sidebar navigation | **PASS** |
| Desktop collapse | **PASS** — `جمع‌کردن منو` → `گسترش منو` |
| Mobile drawer (390px) | **PASS** — drawer opens with IA groups; Courses current |
| Breadcrumb | **PASS** — Command Center / Courses / Details |
| Unauthenticated `/admin` | **PASS** — HTTP **404** (OWNER obfuscation) |
| Storefront `/courses` | **PASS** — HTTP 200 |
| Instructor `/instructor` | **PASS** — HTTP 307 (auth redirect; route intact) |
| Courses listing real API | **PASS** — 16 courses; search `git` → 1; `offerKind=FREE&publicationStatus=PUBLISHED` → 2 |
| Quick-view drawer | **PASS** — fields + workspace / public links; bulk actions explicitly unsupported |
| Course workspace `/admin/courses/[id]` | **PASS** — tabs, curriculum modules/lessons, playback policy note, save/delete controls present |
| Course create `/admin/courses/new` | **PASS** (form load) — all prior editor fields present; create CTA wired to existing form |
| Persist create/update/delete in this session | **NOT EXECUTED** — avoided writing new rows to shared/dev DB during validation; UI + existing API paths retained |

Dev servers: API `:4000`, web `:3000` via dotenv-loaded root `.env`.  
Note: a concurrent `next build` corrupted `.next` mid-session; web was restarted before final re-checks.

---

## 3. Real screenshots

All under `docs/admin-v2/` (application captures, not HTML fixtures):

**Wave 1**

- `wave1-screenshots/wave1-admin-command-center.png`
- `wave1-screenshots/admin-1440-command-center.png`
- `wave1-screenshots/wave1-admin-1440.png`

**Wave 2**

- `wave2-screenshots/wave2-admin-courses.png`
- `wave2-screenshots/wave2-courses-quickview-drawer.png`
- `wave2-screenshots/wave2-course-workspace.png`
- `wave2-screenshots/wave2-course-new.png`
- `wave2-screenshots/wave2-courses-390.png`
- `wave2-screenshots/wave2-courses-390-drawer.png`
- `wave2-screenshots/wave2-courses-768.png`
- `wave2-screenshots/wave2-courses-1280.png`

Viewports exercised via CDP: **1440**, **1280**, **768**, **390**.

---

## 4–5. Premium Course Management & Course Workspace

### Listing (`/admin/courses`)

- Premium filter bar + `AdminDataTable`
- Server-side: `q`, `publicationStatus`, `offerKind`, `sortBy`, `sortDir`, `page`, `pageSize`
- Columns: title/slug, publication, offer/playback (FREE→DX VOD / else SpotPlayer), instructor, price, category, orders, updated, row actions
- Quick-view drawer; edit link; **no unsafe bulk** (API does not support bulk publish/delete)

### Workspace (`/admin/courses/[id]`, `/admin/courses/new`)

- Hero + playback policy banner
- Tabs / sections: course info, category & instructor, pricing & publication, specs, media & playback, SEO, curriculum & lessons, purchase notes
- Existing `CourseEditorForm`, `CurriculumEditor`, `CourseNotesEditor` preserved
- Legacy progressive / SpotPlayer lesson paths still visible in curriculum UI

---

## 6. API integration details

| Surface | Endpoint / path |
| --- | --- |
| List | `GET /admin/courses` — `AdminCourseListQueryDto` (`q`, `publicationStatus`, `offerKind`, `sortBy`, `sortDir`, pagination) |
| Web client | `fetchAdminCourses(AdminCourseListQuery)` in `apps/web/lib/admin.ts` |
| Service | `AdminService.listCourses` — Prisma filters/sort; includes `instructorName`, `orderCount` |
| Create/update/delete | Existing OWNER-guarded admin course APIs (unchanged contract) |
| Auth | Existing `requireOwner` + 404 obfuscation |

No mock data on production admin routes.

---

## 7. Functional parity results

| Capability | Status |
| --- | --- |
| List + pagination controls | Retained / upgraded |
| Search / filter / sort | Added server-side (parity+) |
| Course editor fields | Preserved |
| Curriculum / lessons CRUD UI | Present on workspace |
| Publication / offer / pricing | Present |
| Instructor association | Present |
| SEO / media / notes | Present |
| Playback policy labeling | Added (policy text; legacy playback not removed) |
| Bulk delete/publish | Intentionally **not** invented (API unsupported) |

---

## 8. Test results

| Check | Result |
| --- | --- |
| `@zharfa/web` `tsc --noEmit` | **PASS** |
| `@zharfa/api` `tsc --noEmit` | **PASS** |
| `@zharfa/web` `pnpm build` | **PASS** (exit 0) |
| Automated unit/e2e suite | Not run (no dedicated Wave 2 test package invoked) |
| Browser OWNER validation | **PASS** (see §2) |

---

## 9. Changed files (Wave 2 working tree)

**Modified**

- `apps/api/src/admin/admin.controller.ts`
- `apps/api/src/admin/admin.service.ts`
- `apps/api/src/admin/dto/admin.dto.ts`
- `apps/web/app/admin/admin-control.css`
- `apps/web/app/admin/courses/[id]/page.tsx`
- `apps/web/app/admin/courses/new/page.tsx`
- `apps/web/app/admin/courses/page.tsx`
- `apps/web/components/admin/admin-workspace-tabs.tsx`
- `apps/web/components/admin/control/index.ts`
- `apps/web/lib/admin.ts`

**Added**

- `apps/web/components/admin/control/data-table.tsx`
- `apps/web/components/admin/courses-operations.tsx`
- `docs/admin-v2/wave1-screenshots/*`
- `docs/admin-v2/wave2-screenshots/*`
- `docs/admin-v2/WAVE_1_2_DELIVERABLES.md` (this file)

---

## 10. Remaining risks

1. **Refund access / entitlement gap** — still open; tracked for separately approved fix (not in this wave).
2. **Wave 2 uncommitted** — local only until an explicit commit is requested.
3. **Create/Save/Delete not re-persisted in this validation pass** — UI/API wiring verified; avoid assuming write-path regression coverage without a dedicated write test on disposable data.
4. **Shared `.env` / DB** — worktree uses restored primary env; treat as sensitive; do not commit secrets.
5. **Concurrent `next build` + `next dev`** — can corrupt `.next`; restart web after builds during local QA.
6. **Bulk course actions** — not available; operators must use row-level actions.
7. **Legacy progressive playback** — still present until migration verification completes.
