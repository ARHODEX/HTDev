import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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
  const locale = await getLocale();

  await requireAdminPage("/courses/[id]");
  const { id } = await params;
  const [course, categories] = await Promise.all([
    fetchAdminCourse(id),
    fetchAllAdminCategories(),
  ]);

  if (!course) {
    return <DxcErrorState title={copy(locale, "m6b8e7fcb83e1")} />;
  }

  const lessonCount = course.modules.reduce(
    (sum, m) => sum + m.lessons.length,
    0,
  );
  const coverSrc = courseCoverSrc(course.coverAsset, course.slug);

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "md63bbf2261b6")}
        title={course.title}
        description={copy(locale, "m2a48eb24bedb", { v0: course.modules.length.toLocaleString(locale === "en" ? "en-US" : "fa-IR"), v1: lessonCount.toLocaleString(locale === "en" ? "en-US" : "fa-IR") })}
        actions={
          <DxcLink href="/courses" className="text-sm text-brand-500">
            {copy(locale, "md0a83471114b")}</DxcLink>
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
          label={publicationStatusLabel(locale, course.publicationStatus)}
        />
        <DxcStatusBadge
          status={course.offerKind}
          label={offerKindLabel(locale, course.offerKind)}
        />
        <span className="text-theme-xs text-gray-500 dark:text-gray-400" dir="ltr">
          {course.slug}
        </span>
      </div>
      <DxcPanel title={copy(locale, "m7baf717d7093")} className="mb-6">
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
      <DxcPanel title={copy(locale, "mb11570f55a63")} className="mb-6">
        <CurriculumEditor course={course} />
      </DxcPanel>
      <DxcPanel title={copy(locale, "me26de997617c")}>
        <CourseNotesEditor
          courseId={id}
          title={copy(locale, "mc18e882a1a4e")}
          hint={copy(locale, "m1e482ca7792a")}
        />
      </DxcPanel>
    </>
  );
}
