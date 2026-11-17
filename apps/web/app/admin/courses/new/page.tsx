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
          <p className="admin-page__eyebrow">کاتالوگ · دوره جدید</p>
          <h1 className="admin-page__title">ساخت دوره</h1>
          <p className="admin-page__subtitle">
            ابتدا مشخصات و انتشار را ذخیره کنید؛ سرفصل بعد از ایجاد دوره اضافه
            می‌شود.
          </p>
        </div>
      </header>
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
