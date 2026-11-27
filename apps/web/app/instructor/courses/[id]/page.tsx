import Link from "next/link";
import { Notice } from "@zharfa/ui";
import { fetchInstructorCurriculum } from "../../../../lib/instructor";
import { LessonTitleForm } from "../../../../components/instructor/lesson-title-form";

export default async function InstructorCourse({ params }: { params: Promise<{id: string}> }) {
  const { id } = await params;
  const course = await fetchInstructorCurriculum(id);
  return <section className="admin-page">
    <Link href="/instructor/courses">دوره‌های اختصاص‌یافته</Link>
    <h1>{course?.title ?? "جلسه‌های دوره"}</h1>
    {!course || !Array.isArray(course.draftEditor) ?
      <Notice tone="error" role="alert" title="دریافت جلسه‌های دوره ممکن نشد.">
        <a href={`/instructor/courses/${encodeURIComponent(id)}`}>تلاش دوباره</a>
      </Notice> : <>
      <section className="admin-panel"><h2>پیش‌نویس جدید</h2><LessonTitleForm courseId={id} /></section>
      <section className="admin-panel"><h2>جلسه‌ها</h2>
        {course.draftEditor.length === 0 ? <p>هنوز جلسه‌ای ثبت نشده است.</p> : <ul>
          {course.draftEditor.map(lesson => <li key={lesson.id}>
            {lesson.canEdit ? <LessonTitleForm courseId={id} lesson={lesson} /> : lesson.title}
          </li>)}
        </ul>}
      </section>
    </>}
  </section>;
}
