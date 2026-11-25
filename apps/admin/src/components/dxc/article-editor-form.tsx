"use client";

import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";
import type { TopicOption } from "@/lib/admin-topic-options";
import { useRouter } from "@/i18n/navigation";
import { FormEvent, useState } from "react";
import { DxcFormNotice } from "./form-notice";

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
    <form className="space-y-6" onSubmit={onSubmit}>
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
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
            value={values.slug}
            onChange={(e) => patch({ slug: e.target.value })}
            required
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>خلاصه</FieldLabel>
          <Textarea
            rows={2}
            value={values.summary}
            onChange={(e) => patch({ summary: e.target.value })}
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>متن (Markdown)</FieldLabel>
          <Textarea
            rows={14}
            value={values.body}
            onChange={(e) => patch({ body: e.target.value })}
            required
          />
        </Field>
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
        <Field>
          <FieldLabel>کاور (مسیر دارایی)</FieldLabel>
          <Input
            dir="ltr"
            value={values.coverAsset}
            onChange={(e) => patch({ coverAsset: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>دقیقه مطالعه</FieldLabel>
          <Input
            inputMode="numeric"
            value={values.readingMinutes}
            onChange={(e) => patch({ readingMinutes: e.target.value })}
          />
        </Field>
        <Field className="sm:col-span-2">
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
        <Field className="sm:col-span-2 flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={values.published}
              onChange={(e) => patch({ published: e.target.checked })}
            />
            منتشرشده
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={values.noIndex}
              onChange={(e) => patch({ noIndex: e.target.checked })}
            />
            noIndex
          </label>
        </Field>
      </FieldGroup>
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
    </form>
  );
}