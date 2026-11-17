import Link from "next/link";
import { CourseEditorForm } from "../../../../components/admin/course-editor-form";
import {
  fetchAdminCategories,
  fetchAdminInstructorOptions,
} from "../../../../lib/admin";
import { loadTopicOptionsForEditors } from "../../../../lib/admin-topic-options";

export default async function NewCoursePage() {
  const [categories, topicOptions, instructorOptions] = await Promise.all([
    fetchAdminCategories(),
    loadTopicOptionsForEditors(),
    fetchAdminInstructorOptions(),
  ]);
  return (
    <section className="admin-page admin-course-editor-page">
      <header className="admin-course-workspace__hero">
        <div className="admin-course-workspace__hero-copy">
          <p className="admin-page__eyebrow">فضای کار دوره · ایجاد</p>
          <h1 className="admin-page__title">ساخت دوره</h1>
          <p className="admin-page__subtitle">
            ابتدا مشخصات و انتشار را ذخیره کنید؛ سرفصل بعد از ایجاد دوره اضافه
            می‌شود. FREE → DX VOD · PAID → SpotPlayer.
          </p>
        </div>
        <div className="admin-course-workspace__hero-actions">
          <Link href="/admin/courses" className="admin-course-workspace__ghost">
            بازگشت به فهرست
          </Link>
        </div>
      </header>
      <p className="admin-course-workspace__playback-note" role="note">
        پس از ذخیره، نوع پیشنهاد تجاری سیاست پخش را تعیین می‌کند. قابلیت‌های
        فرم و API فعلی بدون حذف فیلد حفظ شده‌اند.
      </p>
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
    </section>
  );
}
