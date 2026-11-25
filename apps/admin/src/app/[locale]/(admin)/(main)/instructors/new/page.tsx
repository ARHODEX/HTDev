import { InstructorCreateForm } from "@/components/forms/instructor-create-form";
import { DxcLink, DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewInstructorPage() {
  await requireAdminPage("/instructors/new");

  return (
    <>
      <DxcPageHeader
        eyebrow="آموزش"
        title="افزودن مدرس"
        description="ایجاد یا اتصال پروفایل مدرس با شماره موبایل واقعی؛ بدون دادهٔ ساختگی."
        actions={
          <DxcLink
            href="/instructors"
            className="text-sm font-medium text-brand-500"
          >
            بازگشت
          </DxcLink>
        }
      />
      <DxcPanel title="مشخصات مدرس">
        <InstructorCreateForm />
      </DxcPanel>
    </>
  );
}
