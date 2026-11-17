import Link from "next/link";
import { Badge, Notice } from "@zharfa/ui";
import { CourseEditorForm } from "../../../../components/admin/course-editor-form";
import { CourseNotesEditor } from "../../../../components/admin/course-notes-editor";
import { CourseWorkspaceTabs } from "../../../../components/admin/course-workspace-tabs";
import { CurriculumEditor } from "../../../../components/admin/curriculum-editor";
import {
  fetchAdminCategories,
  fetchAdminCourse,
  fetchAdminInstructorOptions,
} from "../../../../lib/admin";
import { loadTopicOptionsForEditors } from "../../../../lib/admin-topic-options";

type Params = Promise<{ id: string }>;

const STATUS_LABEL: Record<string, string> = {
  DRAFT: "پیش‌نویس",
  PUBLISHED: "منتشرشده",
  UNPUBLISHED: "برداشته‌شده",
  ARCHIVED: "بایگانی",
};

const OFFER_LABEL: Record<string, string> = {
  PAID: "پولی",
  FREE: "رایگان",
  PRE_SALE: "پیش‌فروش",
  COMING_SOON: "به‌زودی",
};

export default async function EditCoursePage({ params }: { params: Params }) {
  const { id } = await params;
  const [course, categories, topicOptions, instructorOptions] =
    await Promise.all([
      fetchAdminCourse(id),
      fetchAdminCategories(),
      loadTopicOptionsForEditors(),
      fetchAdminInstructorOptions(),
    ]);

  if (!course) {
    return (
      <section className="admin-page admin-course-editor-page">
        <header className="admin-page__header">
          <div>
            <p className="admin-page__eyebrow">کاتالوگ</p>
            <h1 className="admin-page__title">دوره پیدا نشد</h1>
            <p className="admin-page__subtitle">
              اطلاعات این دوره در دسترس نیست یا دسترسی ندارید. لطفاً دوباره تلاش
              کنید یا به فهرست دوره‌ها بازگردید.
            </p>
          </div>
        </header>
        <Notice tone="warning" title="دسترسی یا داده ناموجود">
          برای ادامه، به <Link href="/admin/courses">فهرست دوره‌ها</Link>{" "}
          برگردید.
        </Notice>
      </section>
    );
  }

  const moduleCount = course.modules.length;
  const lessonCount = course.modules.reduce(
    (sum, mod) => sum + mod.lessons.length,
    0,
  );

  return (
    <section className="admin-page admin-course-editor-page">
      <header className="admin-course-workspace__hero">
        <div className="admin-course-workspace__hero-copy">
          <p className="admin-page__eyebrow">کاتالوگ · ویرایش دوره</p>
          <h1 className="admin-page__title">{course.title}</h1>
          <p className="admin-page__subtitle">
            هر بخش را جداگانه مدیریت کنید: محتوا، انتشار، رسانه، سرفصل و نکات
            خرید.
          </p>
          <div className="admin-course-workspace__meta" aria-label="وضعیت دوره">
            <Badge
              status={
                course.publicationStatus === "PUBLISHED"
                  ? "success"
                  : course.publicationStatus === "DRAFT"
                    ? "pending"
                    : "information"
              }
            >
              {STATUS_LABEL[course.publicationStatus] ??
                course.publicationStatus}
            </Badge>
            <span className="admin-course-workspace__chip">
              {OFFER_LABEL[course.offerKind] ?? course.offerKind}
            </span>
            <span className="admin-course-workspace__chip">
              {moduleCount.toLocaleString("fa-IR")} سرفصل
            </span>
            <span className="admin-course-workspace__chip">
              {lessonCount.toLocaleString("fa-IR")} جلسه
            </span>
            <code className="admin-course-workspace__slug" dir="ltr">
              /courses/{course.slug}
            </code>
          </div>
        </div>
        <div className="admin-course-workspace__hero-actions">
          <Link
            href={`/courses/${course.slug}`}
            className="admin-range__submit"
            target="_blank"
            rel="noreferrer"
          >
            مشاهده عمومی
          </Link>
          <Link href="/admin/courses" className="admin-course-workspace__ghost">
            بازگشت به فهرست
          </Link>
        </div>
      </header>

      <CourseWorkspaceTabs>
        <CourseEditorForm
          courseId={course.id}
          categories={(categories ?? []).map((category) => ({
            id: category.id,
            title: category.title,
          }))}
          topicOptions={topicOptions}
          instructorOptions={instructorOptions ?? []}
          initial={{
            slug: course.slug,
            title: course.title,
            summary: course.summary ?? "",
            description: course.description ?? "",
            instructorName: course.instructorName ?? "",
            instructorProfileId:
              (instructorOptions ?? []).find(
                (p) => p.publicName === course.instructorName,
              )?.id ?? "",
            showInstructor: course.showInstructor,
            categoryId: course.categoryId ?? "",
            publicationStatus: course.publicationStatus,
            offerKind: course.offerKind,
            priceToman: String(course.priceToman),
            compareAtToman:
              course.compareAtToman == null
                ? ""
                : String(course.compareAtToman),
            levelLabel: course.levelLabel ?? "",
            durationHours:
              course.durationHours == null
                ? ""
                : String(course.durationHours),
            featured: course.featured,
            sortOrder: String(course.sortOrder),
            coverAsset: course.coverAsset ?? "",
            previewAsset: course.previewAsset ?? "",
            indexLabel: course.indexLabel ?? "",
            diagramKind: course.diagramKind,
            seoTitle: course.seoTitle ?? "",
            seoDescription: course.seoDescription ?? "",
            ogImage: course.ogImage ?? "",
            noIndex: course.noIndex ?? false,
            topicIds: course.topicIds ?? [],
          }}
        />
        <CurriculumEditor course={course} />
        <article
          id="course-section-notes"
          data-tab-panel="notes"
          className="admin-course-workspace__plate admin-panel"
          role="tabpanel"
          aria-labelledby="course-notes-heading"
        >
          <header className="admin-course-workspace__plate-head">
            <span className="admin-course-workspace__index" aria-hidden>
              ۰۹
            </span>
            <div>
              <h2 id="course-notes-heading">نکات انحصاری قبل از خرید</h2>
              <p>فقط روی همین دوره دیده می‌شود و بعد از نکات عمومی می‌آید.</p>
            </div>
          </header>
          <CourseNotesEditor
            courseId={course.id}
            title="مدیریت نکات"
            hint="متن نکته‌ها را اضافه، ویرایش یا حذف کنید."
          />
        </article>
      </CourseWorkspaceTabs>
    </section>
  );
}
