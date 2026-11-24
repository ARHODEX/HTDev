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

export type ArticleEditorInitial = {
  slug: string;
  title: string;
  summary: string;
  body: string;
  coverAsset: string;
  seoTitle: string;
  seoDescription: string;
  ogImage: string;
  noIndex: boolean;
  published: boolean;
  readingMinutes: string;
  sortOrder: string;
  topicIds: string[];
};

const EMPTY: ArticleEditorInitial = {
  slug: "",
  title: "",
  summary: "",
  body: "",
  coverAsset: "",
  seoTitle: "",
  seoDescription: "",
  ogImage: "",
  noIndex: false,
  published: false,
  readingMinutes: "",
  sortOrder: "0",
  topicIds: [],
};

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

export function ArticleEditorForm({
  articleId,
  initial,
  topicOptions = [],
}: {
  articleId?: string;
  initial?: Partial<ArticleEditorInitial>;
  topicOptions?: TopicOption[];
}) {
  const router = useRouter();
  const { can } = useAdminAccess();
  const [values, setValues] = useState<ArticleEditorInitial>({
    ...EMPTY,
    ...initial,
    topicIds: initial?.topicIds ?? EMPTY.topicIds,
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const seoValues = useMemo(
    () => ({
      entityType: "ARTICLE" as const,
      entityId: articleId,
      title: values.title,
      slug: values.slug,
      seoTitle: values.seoTitle,
      seoDescription: values.seoDescription,
      summary: values.summary,
      body: values.body,
      coverAsset: values.coverAsset,
      ogImage: values.ogImage,
      noIndex: values.noIndex,
      published: values.published,
    }),
    [articleId, values],
  );

  function patch(partial: Partial<ArticleEditorInitial>) {
    setValues((prev) => ({ ...prev, ...partial }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!can("articles.write")) return;
    const minutes = values.readingMinutes.trim();
    setLoading(true);
    setError(null);
    try {
      const saved = await authFetch<{ id: string }>(
        articleId ? `/api/admin/articles/${articleId}` : "/api/admin/articles",
        {
          method: articleId ? "PATCH" : "POST",
          body: JSON.stringify({
            slug: values.slug.trim(),
            title: values.title.trim(),
            summary: values.summary.trim() || null,
            body: values.body.trim(),
            coverAsset: values.coverAsset.trim() || null,
            seoTitle: values.seoTitle.trim() || null,
            seoDescription: values.seoDescription.trim() || null,
            ogImage: values.ogImage.trim() || null,
            noIndex: values.noIndex,
            ...(can("articles.publish") ? { published: values.published } : {}),
            readingMinutes: minutes ? Number(minutes) : null,
            sortOrder: Number(values.sortOrder || 0),
            topicIds: values.topicIds,
          }),
        },
      );
      router.push(`/admin/journal/${saved.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره مقاله ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  async function removeArticle() {
    if (!articleId) return;
    if (!window.confirm("این مقاله حذف شود؟")) return;
    setLoading(true);
    setError(null);
    try {
      await authFetch(`/api/admin/articles/${articleId}`, { method: "DELETE" });
      router.push("/admin/journal");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "حذف مقاله ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      className="editor-form admin-course-workspace__form"
      onSubmit={onSubmit}
    >
      {error ? (
        <Notice tone="error" title="ذخیره نشد">
          {error}
        </Notice>
      ) : null}

      <div className="editor-form__sections">
        <SectionPlate
          id="article-section-content"
          tab="content"
          index="۰۱"
          title="محتوای مقاله"
          hint="عنوان، خلاصه و متنی که در صفحهٔ عمومی ژورنال دیده می‌شود."
        >
          <div className="admin-course-workspace__block">
            <p className="admin-course-workspace__block-label">هویت</p>
            <div className="editor-form__grid">
              <Field
                id="article-title"
                name="title"
                label="عنوان"
                value={values.title}
                onChange={(e) => patch({ title: e.target.value })}
                required
              />
              <Field
                id="article-slug"
                name="slug"
                label="اسلاگ"
                mono
                dir="ltr"
                value={values.slug}
                onChange={(e) => patch({ slug: e.target.value })}
                required
              />
              <Field
                id="article-summary"
                name="summary"
                label="خلاصه"
                className="editor-form__wide"
                value={values.summary}
                onChange={(e) => patch({ summary: e.target.value })}
              />
            </div>
          </div>

          <div className="admin-course-workspace__block">
            <p className="admin-course-workspace__block-label">متن کامل</p>
            <MarkdownEditor
              id="article-body"
              name="body"
              label="متن"
              required
              minLength={20}
              maxLength={60000}
              rows={16}
              value={values.body}
              onChange={(body) => patch({ body })}
              hint="برای عکس/ویدیو دکمهٔ نوار ابزار را بزنید: آپلود، لینک، یا کتابخانه. فایل را هم می‌توانید در متن پیست یا رها کنید."
            />
          </div>
        </SectionPlate>

        <SectionPlate
          id="article-section-taxonomy"
          tab="taxonomy"
          index="۰۲"
          title="موضوعات"
          hint="موضوع‌های مستقل برای کشف مقاله در ژورنال و مسیرهای مرتبط."
        >
          <TopicMultiSelect
            options={topicOptions}
            value={values.topicIds}
            onChange={(topicIds) => patch({ topicIds })}
          />
        </SectionPlate>

        <SectionPlate
          id="article-section-publish"
          tab="publish"
          index="۰۳"
          title="انتشار و مشخصات"
          hint="وضعیت انتشار، زمان مطالعه و ترتیب نمایش در فهرست."
        >
          <div className="admin-course-workspace__split">
            <div className="admin-course-workspace__block">
              <p className="admin-course-workspace__block-label">انتشار</p>
              <label className="editor-check">
                <input
                  type="checkbox"
                  name="published"
                  disabled={!can("articles.publish")}
                  checked={values.published}
                  onChange={(e) => patch({ published: e.target.checked })}
                />
                <span>منتشر شود و در ژورنال عمومی دیده شود</span>
              </label>
            </div>
            <div className="admin-course-workspace__block">
              <p className="admin-course-workspace__block-label">مشخصات</p>
              <div className="editor-form__grid admin-course-workspace__grid-compact">
                <Field
                  id="article-minutes"
                  name="readingMinutes"
                  label="زمان مطالعه (دقیقه)"
                  type="number"
                  min={1}
                  value={values.readingMinutes}
                  onChange={(e) => patch({ readingMinutes: e.target.value })}
                />
                <Field
                  id="article-sort"
                  name="sortOrder"
                  label="ترتیب"
                  type="number"
                  value={values.sortOrder}
                  onChange={(e) => patch({ sortOrder: e.target.value })}
                />
              </div>
            </div>
          </div>
        </SectionPlate>

        <SectionPlate
          id="article-section-media"
          tab="media"
          index="۰۴"
          title="رسانه"
          hint="تصویر کاور برای کارت و صفحهٔ مقاله."
        >
          <div className="admin-course-workspace__block">
            <p className="admin-course-workspace__block-label">کاور</p>
            <AssetImageField
              id="article-cover"
              name="coverAsset"
              label="تصویر کاور"
              value={values.coverAsset}
              placeholder="/artwork/… یا آپلود"
              disabled={loading}
              onChange={(coverAsset) => patch({ coverAsset })}
            />
          </div>
        </SectionPlate>

        <SectionPlate
          id="article-section-seo"
          tab="seo"
          index="۰۵"
          title="تنظیمات SEO"
          hint="عنوان نتایج جستجو، توضیح متا و تحلیل بهینه‌سازی."
        >
          <div className="editor-seo-row">
            <fieldset className="editor-seo">
              <legend>اطلاعات موتور جستجو</legend>
              <Field
                id="article-seo-title"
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
                  rows={3}
                  maxLength={320}
                  value={values.seoDescription}
                  onChange={(e) => patch({ seoDescription: e.target.value })}
                />
              </label>
              <Field
                id="article-og"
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
                const next: Partial<ArticleEditorInitial> = {};
                if (partial.title != null) next.title = partial.title;
                if (partial.slug != null) next.slug = partial.slug;
                if (partial.seoTitle != null) next.seoTitle = partial.seoTitle;
                if (partial.seoDescription != null)
                  next.seoDescription = partial.seoDescription;
                if (partial.summary != null) next.summary = partial.summary;
                if (partial.body != null) next.body = partial.body;
                patch(next);
              }}
            />
          </div>
        </SectionPlate>
      </div>

      <div className="editor-form__actions admin-course-workspace__actions">
        <Button type="submit" loading={loading} disabled={!can("articles.write")}>
          {articleId ? "ذخیره مقاله" : "ایجاد مقاله"}
        </Button>
        <Button href="/admin/journal" variant="secondary">
          بازگشت
        </Button>
        {articleId && can("articles.delete") ? (
          <Button
            type="button"
            variant="danger"
            loading={loading}
            onClick={removeArticle}
          >
            حذف مقاله
          </Button>
        ) : null}
      </div>
    </form>
  );
}
