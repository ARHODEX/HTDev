import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { CourseEditorForm } from "../../../../components/admin/course-editor-form";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import {
  fetchAllAdminCategories,
  fetchAdminInstructorOptions,
} from "../../../../lib/admin";
import { loadTopicOptionsForEditors } from "../../../../lib/admin-topic-options";

export default async function NewCoursePage() {
  await requireAdminPage("/admin/courses/new");
  const [categories, topicOptions, instructorOptions] = await Promise.all([
    fetchAllAdminCategories(),
    loadTopicOptionsForEditors(),
    fetchAdminInstructorOptions(),
  ]);
  return (
    <AdminPageContainer>
      <section className="admin-page admin-course-editor-page">
      <AdminPageHeader
        eyebrow="فضای کار دوره · Wave 10"
        title="ساخت دوره"
        description="ابتدا مشخصات و انتشار را ذخیره کنید؛ سرفصل بعد از ایجاد اضافه می‌شود. FREE → DX VOD · PAID → SpotPlayer."
        actions={
          <Link href="/admin/courses" className="dxc-row-actions__btn">
            بازگشت به فهرست
          </Link>
        }
      />
      <p className="admin-course-workspace__playback-note" role="note">
        پس از ذخیره، نوع پیشنهاد تجاری سیاست پخش را تعیین می‌کند. قابلیت‌های
        فرم و API فعلی بدون حذف فیلد حفظ شده‌اند.
      </p>
      <AdminSurface className="dxc-editor-shell">
        <div className="admin-course-workspace">
        <CourseEditorForm
          categories={(categories ?? []).map((category) => ({
            id: category.id,
            title: category.title,
          }))}
          topicOptions={topicOptions}
          instructorOptions={instructorOptions ?? []}
        />
      </div>
    
      </AdminSurface></section>
    </AdminPageContainer>
  );
}
