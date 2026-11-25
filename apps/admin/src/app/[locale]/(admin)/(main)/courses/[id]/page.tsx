import { CourseEditorForm } from "@/components/forms/course-editor-form";
import {
  DxcDataTable,
  DxcErrorState,
  DxcLink,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import {
  fetchAdminCourse,
  fetchAllAdminCategories,
} from "@/lib/admin";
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
      <div className="mb-4 flex flex-wrap gap-2">
        <DxcStatusBadge
          status={course.publicationStatus}
          label={publicationStatusLabel(course.publicationStatus)}
        />
        <DxcStatusBadge
          status={course.offerKind}
          label={offerKindLabel(course.offerKind)}
        />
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
      <DxcPanel title="سرفصل (خواندنی)">
        <DxcDataTable headers={["فصل", "درس‌ها"]}>
          {course.modules.map((mod) => (
            <DxcRow
              key={mod.id}
              cells={[
                mod.title,
                mod.lessons.length.toLocaleString("fa-IR"),
              ]}
            />
          ))}
        </DxcDataTable>
        <p className="mt-3 text-sm text-gray-500">
          ویرایش سرفصل و یادداشت دوره در موج بعدی (پورت کامل ادیتور وب) اضافه
          می‌شود.
        </p>
      </DxcPanel>
    </>
  );
}