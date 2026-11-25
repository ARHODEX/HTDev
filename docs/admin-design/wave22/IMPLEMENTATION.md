# Wave 22 — Course curriculum & notes in TailAdmin

## Goal

Port the full web admin curriculum editor and course-notes editor into `apps/admin` course detail, plus polish the `/courses` list (premium filter card + cover thumbnails). No mock data; mutations go through the existing Nest/BFF surface.

## What landed

### Courses list (`/courses`)

- `DxcFilterBar` upgraded: clearer header, optional hint, clear-link, soft plate gradient (light + dark).
- Course column shows cover thumbnails via `courseCoverSrc(coverAsset, slug)` with fallback `/artwork/courses/{slug}.svg`.
- Admin serves artwork through `apps/admin/public/artwork/courses` → symlink to `apps/web/public/artwork/courses`.

### Course detail (`/courses/[id]`)

- **مشخصات** — existing `CourseEditorForm` (unchanged).
- **سرفصل‌ها و جلسه‌ها** — `CurriculumEditor` (modules/lessons CRUD, preview flag, optional site video URL + multipart upload).
- **یادداشت‌های دوره** — `CourseNotesEditor` scoped to the course (`cms.manage`).

### APIs used (Nest via BFF)

| Action | Path | Permission (UI gate) |
| --- | --- | --- |
| Add/edit/delete modules | `/api/admin/courses/:id/modules`, `/api/admin/modules/:id` | `courses.write` |
| Add/edit/delete lessons | `/api/admin/courses/:id/lessons`, `/api/admin/lessons/:id` | `courses.write` |
| Lesson video upload | `/api/admin/uploads/lesson-video` (admin BFF) | `uploads.manage` |
| Course notes CRUD | `/api/admin/cms/course-notes` | `cms.manage` |

RBAC remains Nest-enforced on every mutation; UI uses `withAdminPermission` for progressive disclosure only.

## Key files

- `apps/admin/src/components/dxc/page-kit.tsx` — filter bar
- `apps/admin/src/lib/course-cover.ts` — cover URL helper
- `apps/admin/src/app/[locale]/(admin)/(main)/courses/page.tsx`
- `apps/admin/src/app/[locale]/(admin)/(main)/courses/[id]/page.tsx`
- `apps/admin/src/components/forms/curriculum-editor.tsx`
- `apps/admin/src/components/forms/course-notes-editor.tsx`
- `apps/admin/src/app/api/admin/uploads/lesson-video/route.ts`
- `apps/admin/src/lib/media-storage.ts`, `media-duration.ts`
- `apps/admin/public/artwork/courses` (symlink)

## How to preview

1. API on `:4100` (or matching `API_INTERNAL_URL`).
2. From Wave 22 worktree: `pnpm --filter @zharfa/admin exec next dev --port 3100 --hostname localhost`
3. Open `http://localhost:3100/courses` then a course row → detail.

## Customers list (`/customers`) — sort / filter / role badges

Wired to Nest `AdminCustomersQueryDto` (`sortBy`, `sortDir`, `role`, `q`):

| Column | Behavior |
| --- | --- |
| مشتری | Server sort `displayName` |
| نقش | Persian color badges + header filter (`role`) + filter bar |
| تماس | **Not sortable** — API has no email/phone sort; page-only client sort avoided |
| خرید موفق | Server sort `paidOrderCount` |
| مجموع خرید | Server sort `totalSpendToman` |
| عضویت | Server sort `createdAt` |
| عملیات | Pencil edit only (no sort) |

Helpers: `buildSortHref` / `nextSortState` in `list-params.ts`, `DxcSortHeader` / `DxcRoleBadge` in `page-kit.tsx`, `DxcHeaderParamSelect` for header enum filters.

## Notes / blockers

- Lesson video files land under `MEDIA_UPLOAD_DIR` / `storage/media` (same contract as web). Playback of `/media/…` URLs still expects the public web (or shared volume) to serve them.
- Global (all-courses) notes remain a CMS concern; this wave wires **course-scoped** notes on the course detail page.
- Do not push this branch as part of the wave handoff.
