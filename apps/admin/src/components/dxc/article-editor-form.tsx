"use client";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";
import type { TopicOption } from "@/lib/admin-topic-options";
import { useRouter } from "@/i18n/navigation";
import { FormEvent, useMemo, useState, type ReactNode } from "react";
import { AssetImageField } from "./asset-image-field";
import { DxcFormNotice } from "./form-notice";
import { MarkdownEditor } from "./markdown-editor";
import { SeoAssistantPanel } from "./seo-assistant-panel";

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
  index,
  title,
  hint,
  children,
}: {
  index: string;
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <section className="dxc-content-studio__plate">
      <header className="dxc-content-studio__plate-head">
        <span className="dxc-content-studio__index" aria-hidden>
          {index}
        </span>
        <div>
          <h2>{title}</h2>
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

  function patch(p: Partial<ArticleEditorInitial>) {
    setValues((prev) => ({ ...prev, ...p }));
  }

  function toggleTopic(id: string) {
    setValues((prev) => {
      const set = new Set(prev.topicIds);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      return { ...prev, topicIds: [...set] };
    });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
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
            published: values.published,
            readingMinutes: minutes ? Number(minutes) : null,
            sortOrder: Number(values.sortOrder || 0),
            topicIds: values.topicIds,
          }),
        },
      );
      router.push(`/journal/${saved.id}`);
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
    try {
      await authFetch(`/api/admin/articles/${articleId}`, { method: "DELETE" });
      router.push("/journal");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "حذف ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="dxc-content-studio" onSubmit={onSubmit}>
      <div className="dxc-content-studio__main">
        {error ? <DxcFormNotice tone="error" title={error} /> : null}

        <SectionPlate
          index="۰۱"
          title="محتوای مقاله"
          hint="عنوان، خلاصه و متن کامل با ویرایشگر حرفه‌ای Markdown."
        >
          <div className="dxc-content-studio__grid">
            <Field>
              <FieldLabel>عنوان</FieldLabel>
              <Input
                value={values.title}
                onChange={(e) => patch({ title: e.target.value })}
                required
              />
            </Field>
            <Field>
              <FieldLabel>اسلاگ</FieldLabel>
              <Input
                dir="ltr"
                className="font-mono text-sm"
                value={values.slug}
                onChange={(e) => patch({ slug: e.target.value })}
                required
              />
            </Field>
            <Field className="dxc-content-studio__wide">
              <FieldLabel>خلاصه</FieldLabel>
              <Textarea
                rows={2}
                value={values.summary}
                onChange={(e) => patch({ summary: e.target.value })}
              />
            </Field>
            <div className="dxc-content-studio__wide">
              <MarkdownEditor
                id="article-body"
                name="body"
                label="متن مقاله"
                required
                minLength={20}
                maxLength={60000}
                rows={18}
                value={values.body}
                onChange={(body) => patch({ body })}
              />
            </div>
          </div>
        </SectionPlate>

        <SectionPlate
          index="۰۲"
          title="سئو و رسانهٔ کاور"
          hint="عنوان و توضیح سئو را دستی تنظیم کنید؛ آنالایزر کنار صفحه راهنمایی می‌کند."
        >
          <div className="dxc-content-studio__grid">
            <Field>
              <FieldLabel>عنوان سئو</FieldLabel>
              <Input
                value={values.seoTitle}
                onChange={(e) => patch({ seoTitle: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel>توضیح سئو</FieldLabel>
              <Input
                value={values.seoDescription}
                onChange={(e) => patch({ seoDescription: e.target.value })}
              />
            </Field>
            <div className="dxc-content-studio__wide">
              <AssetImageField
                id="article-cover"
                label="تصویر کاور"
                value={values.coverAsset}
                disabled={loading}
                onChange={(coverAsset) => patch({ coverAsset })}
              />
            </div>
            <div className="dxc-content-studio__wide">
              <AssetImageField
                id="article-og"
                label="تصویر اشتراک‌گذاری (OG)"
                value={values.ogImage}
                disabled={loading}
                placeholder="/media/covers/… یا همان کاور"
                onChange={(ogImage) => patch({ ogImage })}
              />
            </div>
          </div>
        </SectionPlate>

        <SectionPlate
          index="۰۳"
          title="موضوعات و انتشار"
          hint="دسته‌بندی ژورنال و وضعیت نمایش عمومی."
        >
          <Field>
            <FieldLabel>موضوعات</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {topicOptions.map((t) => {
                const on = values.topicIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      on
                        ? "bg-brand-500 text-white"
                        : "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-300"
                    }`}
                    onClick={() => toggleTopic(t.id)}
                  >
                    {t.name}
                  </button>
                );
              })}
            </div>
          </Field>
          <div className="dxc-content-studio__grid">
            <Field>
              <FieldLabel>دقیقه مطالعه</FieldLabel>
              <Input
                inputMode="numeric"
                value={values.readingMinutes}
                onChange={(e) => patch({ readingMinutes: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel>ترتیب نمایش</FieldLabel>
              <Input
                inputMode="numeric"
                value={values.sortOrder}
                onChange={(e) => patch({ sortOrder: e.target.value })}
              />
            </Field>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              <input
                type="checkbox"
                checked={values.published}
                onChange={(e) => patch({ published: e.target.checked })}
              />
              منتشرشده
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              <input
                type="checkbox"
                checked={values.noIndex}
                onChange={(e) => patch({ noIndex: e.target.checked })}
              />
              noIndex
            </label>
          </div>
        </SectionPlate>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={loading}>
            {loading ? "…" : "ذخیره مقاله"}
          </Button>
          {articleId ? (
            <Button
              type="button"
              variant="destructive"
              disabled={loading}
              onClick={() => void removeArticle()}
            >
              حذف
            </Button>
          ) : null}
        </div>
      </div>

      <SeoAssistantPanel
        values={seoValues}
        onApply={(next) =>
          patch({
            ...(next.seoTitle != null ? { seoTitle: next.seoTitle } : {}),
            ...(next.seoDescription != null
              ? { seoDescription: next.seoDescription }
              : {}),
            ...(next.slug != null ? { slug: next.slug } : {}),
            ...(next.summary != null ? { summary: next.summary } : {}),
            ...(next.body != null ? { body: next.body } : {}),
          })
        }
      />
    </form>
  );
}
