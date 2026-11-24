import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { Badge, Notice } from "@zharfa/ui";
import { CourseEditorForm } from "../../../../components/admin/course-editor-form";
import { CourseNotesEditor } from "../../../../components/admin/course-notes-editor";
import { CourseWorkspaceTabs } from "../../../../components/admin/course-workspace-tabs";
import { CurriculumEditor } from "../../../../components/admin/curriculum-editor";
import {
  AdminPageHeader,
  AdminPageContainer,
} from "../../../../components/admin/control/primitives";
import {
  fetchAllAdminCategories,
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

function playbackPolicyLabel(offerKind: string) {
  if (offerKind === "FREE") {
    return "پخش: DX VOD (دوره رایگان)";
  }
  return "پخش: SpotPlayer (دوره پولی / پیش‌فروش)";
}

export default async function EditCoursePage({ params }: { params: Params }) {
  await requireAdminPage("/admin/courses/[id]");
  const { id } = await params;
  const [course, categories, topicOptions, instructorOptions] =
    await Promise.all([
      fetchAdminCourse(id),
      fetchAllAdminCategories(),
      loadTopicOptionsForEditors(),
      fetchAdminInstructorOptions(),
    ]);

  if (!course) {
    return (
      <AdminPageContainer>
        <section className="admin-page admin-course-editor-page">
        <AdminPageHeader
          eyebrow="کاتالوگ"
          title="دوره پیدا نشد"
          description="اطلاعات این دوره در دسترس نیست یا دسترسی ندارید."
          actions={
            <Link href="/admin/courses" className="dxc-row-actions__btn">
              بازگشت به فهرست
            </Link>
          }
        />
        <Notice tone="warning" title="دسترسی یا داده ناموجود">
          برای ادامه، به <Link href="/admin/courses">فهرست دوره‌ها</Link>{" "}
          برگردید.
        </Notice>
      </section>
      </AdminPageContainer>
    );
  }

  const moduleCount = course.modules.length;
  const lessonCount = course.modules.reduce(
    (sum, mod) => sum + mod.lessons.length,
    0,
  );

  return (
    <AdminPageContainer>
      <section className="admin-page admin-course-editor-page">
      <header className="admin-course-workspace__hero dxc-workspace-hero">
        <div className="admin-course-workspace__hero-copy">
          <p className="admin-page__eyebrow">فضای کار دوره</p>
          <h1 className="admin-page__title">{course.title}</h1>
          <p className="admin-page__subtitle">
            همهٔ قابلیت‌های قبلی حفظ شده‌اند؛ بخش‌ها برای عملیات روزمره تفکیک
            شده‌اند.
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

      <p className="admin-course-workspace__playback-note" role="note">
        سیاست پخش محصول: دورهٔ <strong>رایگان → DX VOD</strong>، دورهٔ{" "}
        <strong>پولی → SpotPlayer</strong>. وضعیت فعلی این دوره:{" "}
        {playbackPolicyLabel(course.offerKind)}. مسیرهای legacy تا تأیید مهاجرت
        حفظ می‌شوند.{" "}
        <Link href={`/admin/vod-ops?course=${encodeURIComponent(course.slug)}`}>
          تشخیص VOD
        </Link>
        {" · "}
        <Link
          href={`/admin/vod-migration?courseSlug=${encodeURIComponent(course.slug)}`}
        >
          مهاجرت درس‌ها
        </Link>
        {" · "}
        <Link href="/admin/spotplayer">SpotPlayer</Link>
      </p>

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
    </AdminPageContainer>
  );
}
