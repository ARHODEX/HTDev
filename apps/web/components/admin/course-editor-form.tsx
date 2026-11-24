"use client";

import { useAdminAccess } from "./admin-access";

import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState, type ReactNode } from "react";
import { Button, Field, Notice } from "@zharfa/ui";
import { authFetch } from "../../lib/api-client";
import { AssetImageField } from "./asset-image-field";
import { MarkdownEditor } from "./markdown-editor";
import { SeoAssistantPanel } from "./seo-assistant-panel";
import { TopicMultiSelect, type TopicOption } from "./topic-multi-select";

type CategoryOption = { id: string; title: string };
type InstructorOption = { id: string; publicName: string; commissionBps: number | null };

export type CourseEditorInitial = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  instructorName: string;
  instructorProfileId: string;
  showInstructor: boolean;
  categoryId: string;
  publicationStatus: string;
  offerKind: string;
  priceToman: string;
  compareAtToman: string;
  levelLabel: string;
  durationHours: string;
  featured: boolean;
  sortOrder: string;
  coverAsset: string;
  previewAsset: string;
  indexLabel: string;
  diagramKind: string;
  seoTitle: string;
  seoDescription: string;
  ogImage: string;
  noIndex: boolean;
  topicIds: string[];
};

const EMPTY: CourseEditorInitial = {
  slug: "",
  title: "",
  summary: "",
  description: "",
  instructorName: "",
  instructorProfileId: "",
  showInstructor: false,
  categoryId: "",
  publicationStatus: "DRAFT",
  offerKind: "COMING_SOON",
  priceToman: "0",
  compareAtToman: "",
  levelLabel: "",
  durationHours: "",
  featured: false,
  sortOrder: "0",
  coverAsset: "",
  previewAsset: "",
  indexLabel: "",
  diagramKind: "BOUNDARY",
  seoTitle: "",
  seoDescription: "",
  ogImage: "",
  noIndex: false,
  topicIds: [],
};

const MAX_VIDEO_BYTES = 150 * 1024 * 1024;

function SectionPlate({
  id,
  tab,
  index,
  title,
  hint,
  children,
}: {
  id: string;
  tab: string;
  index: string;
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-tab-panel={tab}
      className="editor-form__section admin-course-workspace__plate"
      role="tabpanel"
      aria-labelledby={`${id}-heading`}
    >
      <header className="admin-course-workspace__plate-head">
        <span className="admin-course-workspace__index" aria-hidden>
          {index}
        </span>
        <div>
          <h2 id={`${id}-heading`}>{title}</h2>
          <p>{hint}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

export function CourseEditorForm({
  courseId,
  initial,
  categories,
  topicOptions = [],
  instructorOptions = [],
}: {
  courseId?: string;
  initial?: Partial<CourseEditorInitial>;
  categories: CategoryOption[];
  topicOptions?: TopicOption[];
  instructorOptions?: InstructorOption[];
}) {
  const router = useRouter();
  const { can } = useAdminAccess();
  const [values, setValues] = useState<CourseEditorInitial>({
    ...EMPTY,
    ...initial,
    topicIds: initial?.topicIds ?? EMPTY.topicIds,
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoNote, setVideoNote] = useState<string | null>(null);

  const seoValues = useMemo(
    () => ({
      entityType: "COURSE" as const,
      entityId: courseId,
      title: values.title,
      slug: values.slug,
      seoTitle: values.seoTitle,
      seoDescription: values.seoDescription,
      summary: values.summary,
      body: values.description,
      coverAsset: values.coverAsset,
      ogImage: values.ogImage,
      noIndex: values.noIndex,
      published: values.publicationStatus === "PUBLISHED",
    }),
    [courseId, values],
  );

  function patch(partial: Partial<CourseEditorInitial>) {
    setValues((prev) => ({ ...prev, ...partial }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!can("courses.write")) return;
    setError(null);
    const selectedProfile = instructorOptions.find(
      (p) => p.id === values.instructorProfileId,
    );
    const instructorRaw =
      selectedProfile?.publicName.trim() || values.instructorName.trim();
    const offerKind = values.offerKind;
    const priceToman = Number(values.priceToman || 0);
    const compareRaw = values.compareAtToman.trim();
    const durationRaw = values.durationHours.trim();
    const body = {
      slug: values.slug.trim(),
      title: values.title.trim(),
      summary: values.summary.trim() || null,
      description: values.description.trim() || null,
      instructorName: instructorRaw || null,
      showInstructor: Boolean(instructorRaw && values.showInstructor),
      categoryId: values.categoryId || null,
      ...(can("courses.publish") ? { publicationStatus: values.publicationStatus } : {}),
      offerKind,
      priceToman: offerKind === "FREE" ? 0 : priceToman,
      compareAtToman: compareRaw ? Number(compareRaw) : null,
      levelLabel: values.levelLabel.trim() || null,
      durationHours: durationRaw ? Number(durationRaw) : null,
      featured: values.featured,
      sortOrder: Number(values.sortOrder || 0),
      coverAsset: values.coverAsset.trim() || null,
      previewAsset: values.previewAsset.trim() || null,
      indexLabel: values.indexLabel.trim() || null,
      diagramKind: values.diagramKind || "BOUNDARY",
      seoTitle: values.seoTitle.trim() || null,
      seoDescription: values.seoDescription.trim() || null,
      ogImage: values.ogImage.trim() || null,
      noIndex: values.noIndex,
      topicIds: values.topicIds,
    };

    setLoading(true);
    try {
      const saved = await authFetch<{ id: string }>(
        courseId ? `/api/admin/courses/${courseId}` : "/api/admin/courses",
        {
          method: courseId ? "PATCH" : "POST",
          body: JSON.stringify(body),
        },
      );
      if (selectedProfile && can("instructors.manage")) {
        await authFetch("/api/admin/instructors/assignments", {
          method: "POST",
          body: JSON.stringify({
            courseId: saved.id,
            instructorProfileId: selectedProfile.id,
            isPrimary: true,
            syncDisplayName: true,
          }),
        });
      }
      router.push(`/admin/courses/${saved.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره دوره ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  async function removeCourse() {
    if (!courseId) return;
    if (!window.confirm("این دوره حذف شود؟ اگر سفارش داشته باشد حذف نمی‌شود."))
      return;
    setError(null);
    setLoading(true);
    try {
      await authFetch(`/api/admin/courses/${courseId}`, { method: "DELETE" });
      router.push("/admin/courses");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "حذف دوره ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="editor-form admin-course-workspace__form" onSubmit={onSubmit}>
      {error ? (
        <Notice tone="error" title="ذخیره نشد">
          {error}
        </Notice>
      ) : null}

      <div className="editor-form__sections">
        <SectionPlate
          id="course-section-content"
          tab="content"
          index="۰۱"
          title="محتوای دوره"
          hint="عنوان، خلاصه و توضیحی که در صفحهٔ عمومی دوره دیده می‌شود."
        >
          <div className="admin-course-workspace__block">
            <p className="admin-course-workspace__block-label">هویت</p>
            <div className="editor-form__grid">
              <Field
                id="course-title"
                name="title"
                label="عنوان"
                value={values.title}
                onChange={(e) => patch({ title: e.target.value })}
                required
              />
              <Field
                id="course-slug"
                name="slug"
                label="اسلاگ"
                mono
                dir="ltr"
                value={values.slug}
                onChange={(e) => patch({ slug: e.target.value })}
                required
              />
              <Field
                id="course-summary"
                name="summary"
                label="خلاصه"
                className="editor-form__wide"
                value={values.summary}
                onChange={(e) => patch({ summary: e.target.value })}
              />
            </div>
          </div>

          <div className="admin-course-workspace__block">
            <p className="admin-course-workspace__block-label">مدرس</p>
            <div className="admin-course-workspace__instructor">
              <label className="z-field" htmlFor="course-instructor">
                <span className="z-field__label">مدرس اختصاص‌یافته</span>
                <select
                  id="course-instructor"
                  className="z-field__control"
                  name="instructorProfileId"
                  value={values.instructorProfileId}
                  onChange={(e) => {
                    const profile = instructorOptions.find(
                      (p) => p.id === e.target.value,
                    );
                    patch({
                      instructorProfileId: e.target.value,
                      instructorName: profile?.publicName ?? "",
                      showInstructor: e.target.value
                        ? values.showInstructor
                        : false,
                    });
                  }}
                >
                  <option value="">بدون مدرس (کل مبلغ به پلتفرم)</option>
                  {instructorOptions.map((instructor) => (
                    <option key={instructor.id} value={instructor.id}>
                      {instructor.publicName} (
                      {instructor.commissionBps == null ? "دسترسی محدود" : `${(instructor.commissionBps / 100).toFixed(0)}%`})
                    </option>
                  ))}
                  {!values.instructorProfileId && values.instructorName ? (
                    <option value="">
                      {values.instructorName} (فقط نمایش — پروفایل وصل نیست)
                    </option>
                  ) : null}
                </select>
              </label>
              <label className="editor-check">
                <input
                  type="checkbox"
                  name="showInstructor"
                  checked={values.showInstructor}
                  disabled={!values.instructorProfileId && !values.instructorName}
                  onChange={(e) => patch({ showInstructor: e.target.checked })}
                />
                <span>نمایش در صفحهٔ عمومی دوره</span>
              </label>
            </div>
          </div>

          <div className="admin-course-workspace__block">
            <p className="admin-course-workspace__block-label">توضیح کامل</p>
            <MarkdownEditor
              id="course-description"
              name="description"
              label="توضیح"
              variant="full"
              rows={12}
              value={values.description}
              onChange={(description) => patch({ description })}
            />
          </div>
        </SectionPlate>

        <SectionPlate
          id="course-section-taxonomy"
          tab="taxonomy"
          index="۰۲"
          title="دسته‌بندی"
          hint="دستهٔ تخت و موضوع‌های مستقل برای کشف دوره در کاتالوگ."
        >
          <div className="editor-form__grid">
            <label className="z-field">
              <span className="z-field__label">دسته</span>
              <select
                className="z-field__control"
                name="categoryId"
                value={values.categoryId}
                onChange={(e) => patch({ categoryId: e.target.value })}
              >
                <option value="">بدون دسته</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="editor-form__wide">
              <TopicMultiSelect
                options={topicOptions}
                value={values.topicIds}
                onChange={(topicIds) => patch({ topicIds })}
              />
            </div>
          </div>
        </SectionPlate>

        <SectionPlate
          id="course-section-offer"
          tab="offer"
          index="۰۳"
          title="انتشار و قیمت‌گذاری"
          hint="وضعیت نمایش عمومی و شرایط خرید را جدا از محتوا نگه دارید."
        >
          <div className="admin-course-workspace__split">
            <div className="admin-course-workspace__block">
              <p className="admin-course-workspace__block-label">انتشار</p>
              <div className="editor-form__grid admin-course-workspace__grid-compact">
                <label className="z-field">
                  <span className="z-field__label">وضعیت انتشار</span>
                  <select
                    className="z-field__control"
                    name="publicationStatus"
                    disabled={!can("courses.publish")}
                    value={values.publicationStatus}
                    onChange={(e) =>
                      patch({ publicationStatus: e.target.value })
                    }
                  >
                    <option value="DRAFT">پیش‌نویس</option>
                    <option value="PUBLISHED">منتشرشده</option>
                    <option value="UNPUBLISHED">برداشته‌شده</option>
                    <option value="ARCHIVED">بایگانی</option>
                  </select>
                </label>
                <label className="z-field">
                  <span className="z-field__label">نوع پیشنهاد</span>
                  <select
                    className="z-field__control"
                    name="offerKind"
                    value={values.offerKind}
                    onChange={(e) => patch({ offerKind: e.target.value })}
                  >
                    <option value="PAID">پولی</option>
                    <option value="FREE">رایگان</option>
                    <option value="PRE_SALE">پیش‌فروش</option>
                    <option value="COMING_SOON">به‌زودی</option>
                  </select>
                </label>
              </div>
            </div>
            <div className="admin-course-workspace__block">
              <p className="admin-course-workspace__block-label">قیمت</p>
              <div className="editor-form__grid admin-course-workspace__grid-compact">
                <Field
                  id="course-price"
                  name="priceToman"
                  label="قیمت (تومان)"
                  type="number"
                  min={0}
                  value={values.priceToman}
                  onChange={(e) => patch({ priceToman: e.target.value })}
                />
                <Field
                  id="course-compare"
                  name="compareAtToman"
                  label="قیمت قبل از تخفیف"
                  type="number"
                  min={0}
                  value={values.compareAtToman}
                  onChange={(e) => patch({ compareAtToman: e.target.value })}
                />
              </div>
            </div>
          </div>
        </SectionPlate>

        <SectionPlate
          id="course-section-details"
          tab="details"
          index="۰۴"
          title="مشخصات دوره"
          hint="سطح، مدت و ترتیب نمایش در فهرست دوره‌ها."
        >
          <div className="editor-form__grid">
            <Field
              id="course-level"
              name="levelLabel"
              label="سطح"
              value={values.levelLabel}
              onChange={(e) => patch({ levelLabel: e.target.value })}
              placeholder="مقدماتی، میانی، پیشرفته"
            />
            <Field
              id="course-hours"
              name="durationHours"
              label="مدت (ساعت)"
              type="number"
              min={0}
              step="0.5"
              value={values.durationHours}
              onChange={(e) => patch({ durationHours: e.target.value })}
            />
            <Field
              id="course-sort"
              name="sortOrder"
              label="ترتیب"
              type="number"
              value={values.sortOrder}
              onChange={(e) => patch({ sortOrder: e.target.value })}
            />
          </div>
        </SectionPlate>

        <SectionPlate
          id="course-section-media"
          tab="media"
          index="۰۵"
          title="رسانه"
          hint="جلد و ویدیوی معرفی برای هیرو صفحهٔ دوره."
        >
          <div className="admin-course-workspace__split">
            <div className="admin-course-workspace__block">
              <p className="admin-course-workspace__block-label">تصویر جلد</p>
              <AssetImageField
                id="course-cover"
                name="coverAsset"
                label="مسیر یا آپلود تصویر"
                value={values.coverAsset}
                placeholder="/artwork/courses/… یا آپلود"
                disabled={loading}
                onChange={(coverAsset) => patch({ coverAsset })}
              />
            </div>
            <div className="admin-course-workspace__block">
              <p className="admin-course-workspace__block-label">ویدیوی معرفی</p>
              <div className="video-source">
                <label className="z-field" htmlFor="course-preview">
                  <span className="z-field__label">لینک ویدیو</span>
                  <input
                    id="course-preview"
                    className="z-field__control"
                    name="previewAsset"
                    dir="ltr"
                    value={values.previewAsset}
                    placeholder="https://…/intro.mp4 یا /media/lessons/…"
                    onChange={(e) => patch({ previewAsset: e.target.value })}
                  />
                </label>
                <label className="video-source__file">
                  <span>
                    {videoBusy
                      ? "در حال بارگذاری…"
                      : "یا فایل mp4، webm یا ogg را بارگذاری کنید"}
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/ogg,.mp4,.webm,.ogg"
                    disabled={videoBusy || loading}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (!file) return;
                      if (file.size <= 0 || file.size > MAX_VIDEO_BYTES) {
                        setVideoNote(
                          "حجم ویدیو باید کمتر از ۱۵۰ مگابایت باشد.",
                        );
                        return;
                      }
                      const body = new FormData();
                      body.set("file", file);
                      setVideoBusy(true);
                      setVideoNote(null);
                      void (async () => {
                        try {
                          const res = await fetch(
                            "/api/admin/uploads/lesson-video",
                            { method: "POST", body },
                          );
                          const data = (await res.json()) as {
                            url?: string;
                            message?: string;
                          };
                          if (!res.ok || !data.url) {
                            throw new Error(
                              data.message || "بارگذاری ویدیو ناموفق بود.",
                            );
                          }
                          patch({ previewAsset: data.url });
                          setVideoNote(
                            "فایل بارگذاری شد. ذخیره دوره را بزنید تا روی هیرو بنشیند.",
                          );
                        } catch (err) {
                          setVideoNote(
                            err instanceof Error
                              ? err.message
                              : "بارگذاری ویدیو ناموفق بود.",
                          );
                        } finally {
                          setVideoBusy(false);
                        }
                      })();
                    }}
                  />
                </label>
                {videoNote ? (
                  <p className="admin-page__hint">{videoNote}</p>
                ) : null}
                <p className="admin-page__hint">
                  اگر پر باشد، در صفحهٔ دوره به‌جای تصویر جلد پخش می‌شود؛ تصویر
                  جلد به‌عنوان پوستر ویدیو می‌ماند.
                </p>
              </div>
            </div>
          </div>
        </SectionPlate>

        <SectionPlate
          id="course-section-seo"
          tab="seo"
          index="۰۶"
          title="تنظیمات SEO"
          hint="عنوان نتایج جستجو، توضیح متا و تحلیل بهینه‌سازی."
        >
          <div className="editor-seo-row">
            <fieldset className="editor-seo">
              <legend>اطلاعات موتور جستجو</legend>
              <Field
                id="course-seo-title"
                name="seoTitle"
                label="عنوان سئو"
                value={values.seoTitle}
                onChange={(e) => patch({ seoTitle: e.target.value })}
              />
              <label className="z-field">
                <span className="z-field__label">توضیح سئو</span>
                <textarea
                  className="z-field__control"
                  name="seoDescription"
                  value={values.seoDescription}
                  onChange={(e) => patch({ seoDescription: e.target.value })}
                  rows={3}
                  maxLength={320}
                />
              </label>
              <Field
                id="course-og"
                name="ogImage"
                label="تصویر اشتراک‌گذاری"
                mono
                dir="ltr"
                value={values.ogImage}
                onChange={(e) => patch({ ogImage: e.target.value })}
              />
              <label className="editor-check">
                <input
                  type="checkbox"
                  name="noIndex"
                  checked={values.noIndex}
                  onChange={(e) => patch({ noIndex: e.target.checked })}
                />
                <span>در موتور جستجو ایندکس نشود</span>
              </label>
            </fieldset>
            <SeoAssistantPanel
              values={seoValues}
              onApply={(partial) => {
                const next: Partial<CourseEditorInitial> = {};
                if (partial.title != null) next.title = partial.title;
                if (partial.slug != null) next.slug = partial.slug;
                if (partial.seoTitle != null) next.seoTitle = partial.seoTitle;
                if (partial.seoDescription != null)
                  next.seoDescription = partial.seoDescription;
                if (partial.summary != null) next.summary = partial.summary;
                if (partial.body != null) next.description = partial.body;
                patch(next);
              }}
            />
          </div>
        </SectionPlate>

        <SectionPlate
          id="course-section-card"
          tab="seo"
          index="۰۷"
          title="نمایش کارت دوره"
          hint="برچسب و نمودار کارت در بخش‌های منتخب سایت."
        >
          <div className="editor-form__grid">
            <Field
              id="course-index"
              name="indexLabel"
              label="برچسب شاخص کارت"
              value={values.indexLabel}
              onChange={(e) => patch({ indexLabel: e.target.value })}
            />
            <label className="z-field">
              <span className="z-field__label">نمودار کارت</span>
              <select
                className="z-field__control"
                name="diagramKind"
                value={values.diagramKind}
                onChange={(e) => patch({ diagramKind: e.target.value })}
              >
                <option value="BOUNDARY">مرز</option>
                <option value="CHAIN">زنجیره</option>
              </select>
            </label>
            <label className="editor-check editor-form__wide">
              <input
                type="checkbox"
                name="featured"
                checked={values.featured}
                onChange={(e) => patch({ featured: e.target.checked })}
              />
              <span>نمایش در بخش ویژه صفحه اصلی</span>
            </label>
          </div>
        </SectionPlate>
      </div>

      <div className="editor-form__actions admin-course-workspace__actions">
        <Button type="submit" loading={loading} disabled={!can("courses.write")}>
          {courseId ? "ذخیره تغییرات" : "ایجاد دوره"}
        </Button>
        <Button href="/admin/courses" variant="secondary">
          بازگشت به فهرست
        </Button>
        {courseId && can("courses.delete") ? (
          <Button
            type="button"
            variant="danger"
            disabled={loading}
            onClick={() => void removeCourse()}
          >
            حذف دوره
          </Button>
        ) : null}
      </div>
    </form>
  );
}
