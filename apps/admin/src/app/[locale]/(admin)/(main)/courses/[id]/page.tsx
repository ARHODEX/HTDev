import { CourseEditorForm } from "@/components/forms/course-editor-form";
import { CourseNotesEditor } from "@/components/forms/course-notes-editor";
import { CurriculumEditor } from "@/components/forms/curriculum-editor";
import {
  DxcErrorState,
  DxcLink,
  DxcPageHeader,
  DxcPanel,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import {
  fetchAdminCourse,
  fetchAllAdminCategories,
} from "@/lib/admin";
import { courseCoverSrc } from "@/lib/course-cover";
import { requireAdminPage } from "@/lib/require-admin";
import { offerKindLabel, publicationStatusLabel } from "@/lib/status-labels";

type Params = Promise<{ id: string }>;

export default async function CourseDetailPage({ params }: { params: Params }) {
  await requireAdminPage("/courses/[id]");
  const { id } = await params;
  const [course, categories] = await Promise.all([
    fetchAdminCourse(id),
    fetchAllAdminCategories(),
  ]);

  if (!course) {
    return <DxcErrorState title="دوره یافت نشد" />;
  }

  const lessonCount = course.modules.reduce(
    (sum, m) => sum + m.lessons.length,
    0,
  );
  const coverSrc = courseCoverSrc(course.coverAsset, course.slug);

  return (
    <>
      <DxcPageHeader
        eyebrow="میزکار دوره"
        title={course.title}
        description={`${course.modules.length.toLocaleString("fa-IR")} فصل · ${lessonCount.toLocaleString("fa-IR")} درس`}
        actions={
          <DxcLink href="/courses" className="text-sm text-brand-500">
            فهرست
          </DxcLink>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="relative size-14 shrink-0 overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 shadow-theme-xs dark:border-gray-800 dark:bg-gray-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverSrc}
            alt=""
            width={56}
            height={56}
            className="size-full object-cover"
          />
        </span>
        <DxcStatusBadge
          status={course.publicationStatus}
          label={publicationStatusLabel(course.publicationStatus)}
        />
        <DxcStatusBadge
          status={course.offerKind}
          label={offerKindLabel(course.offerKind)}
        />
        <span className="text-theme-xs text-gray-500 dark:text-gray-400" dir="ltr">
          {course.slug}
        </span>
      </div>
      <DxcPanel title="مشخصات" className="mb-6">
        <CourseEditorForm
          courseId={id}
          categories={(categories ?? []).map((c) => ({
            id: c.id,
            title: c.title,
          }))}
          initial={{
            title: course.title,
            slug: course.slug,
            summary: course.summary ?? "",
            description: course.description ?? "",
            categoryId: course.categoryId ?? "",
            publicationStatus: course.publicationStatus,
            offerKind: course.offerKind,
            priceToman: String(course.priceToman),
            instructorName: course.instructorName ?? "",
            sortOrder: String(course.sortOrder),
            featured: course.featured,
          }}
        />
      </DxcPanel>
      <DxcPanel title="سرفصل‌ها و جلسه‌ها" className="mb-6">
        <CurriculumEditor course={course} />
      </DxcPanel>
      <DxcPanel title="یادداشت‌های دوره">
        <CourseNotesEditor
          courseId={id}
          title="نکات اختصاصی این دوره"
          hint="این نکات فقط روی صفحهٔ همین دوره نمایش داده می‌شوند. برای نکات سراسری از بخش CMS استفاده کنید."
        />
      </DxcPanel>
    </>
  );
}
