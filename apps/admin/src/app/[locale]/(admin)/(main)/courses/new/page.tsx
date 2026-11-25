import { CourseEditorForm } from "@/components/forms/course-editor-form";
import { DxcLink, DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { fetchAllAdminCategories } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewCoursePage() {
  await requireAdminPage("/courses/new");
  const categories = (await fetchAllAdminCategories()) ?? [];

  return (
    <>
      <DxcPageHeader
        eyebrow="کاتالوگ"
        title="ساخت دوره"
        description="FREE → DX VOD · PAID → SpotPlayer. پس از ذخیره، سرفصل از همین میزکار ادامه می‌یابد."
        actions={
          <DxcLink href="/courses" className="text-sm text-brand-500">
            بازگشت
          </DxcLink>
        }
      />
      <DxcPanel title="مشخصات پایه">
        <CourseEditorForm
          categories={categories.map((c) => ({ id: c.id, title: c.title }))}
        />
      </DxcPanel>
    </>
  );
}