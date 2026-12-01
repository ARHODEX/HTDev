"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";
import type { TopicOption } from "@/lib/admin-topic-options";
import { cn } from "@/utils";

const fieldLabelClass =
  "space-y-1.5 text-sm font-medium text-gray-700 dark:text-gray-200";

const selectClass = cn(
  "dxc-native-select h-11 w-full rounded-[10px] border border-gray-300 bg-white text-sm text-gray-800 shadow-theme-xs outline-hidden transition-colors",
  "focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20",
  "dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:focus:border-brand-500/40",
);

export function TopicEditorForm({
  topicId,
  parentOptions,
  initial,
}: {
  topicId?: string;
  parentOptions: TopicOption[];
  initial?: {
    name: string;
    slug: string;
    description: string;
    status: string;
    sortOrder: string;
    parentTopicId: string;
    indexable: boolean;
  };
}) {
  const locale = useLocale();

  const router = useRouter();
  const values = {
    name: "",
    slug: "",
    description: "",
    status: "DRAFT",
    sortOrder: "0",
    parentTopicId: "",
    indexable: true,
    ...initial,
  };
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setLoading(true);
    setError(null);
    try {
      await authFetch(topicId ? `/api/admin/topics/${topicId}` : "/api/admin/topics", {
        method: topicId ? "PATCH" : "POST",
        body: JSON.stringify({
          name: String(form.get("name") || "").trim(),
          slug: String(form.get("slug") || "").trim().toLowerCase(),
          description: String(form.get("description") || "").trim() || null,
          status: String(form.get("status") || "DRAFT"),
          sortOrder: Number(form.get("sortOrder") || 0),
          parentTopicId: String(form.get("parentTopicId") || "").trim() || null,
          indexable: form.get("indexable") === "on",
        }),
      });
      router.push("/topics");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m087d6bd4e7cb"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="dxc-editor-form space-y-5" onSubmit={onSubmit}>
      {error ? (
        <p className="rounded-[12px] border border-error-200 bg-error-50 px-3 py-2 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
          {error}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={fieldLabelClass}>
          {copy(locale, "m45dd06ba40e4")}<Input name="name" defaultValue={values.name} required />
        </label>
        <label className={fieldLabelClass}>
          {copy(locale, "ma5df06bf169d")}<Input name="slug" dir="ltr" defaultValue={values.slug} required />
        </label>
        <label className={cn(fieldLabelClass, "col-span-full")}>
          {copy(locale, "md47dc50e87c9")}<Textarea name="description" defaultValue={values.description} rows={3} />
        </label>
        <label className={fieldLabelClass}>
          {copy(locale, "m8ae54bd449de")}<select
            name="parentTopicId"
            defaultValue={values.parentTopicId}
            className={selectClass}
          >
            <option value="">—</option>
            {parentOptions
              .filter((p) => p.id !== topicId)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        <label className={fieldLabelClass}>
          {copy(locale, "m55518965c603")}<select name="status" defaultValue={values.status} className={selectClass}>
            <option value="DRAFT">{copy(locale, "m7d739ea1cc07")}</option>
            <option value="PUBLISHED">{copy(locale, "m082d672dafc4")}</option>
            <option value="ARCHIVED">{copy(locale, "m5ac3e17b1057")}</option>
          </select>
        </label>
        <label className={fieldLabelClass}>
          {copy(locale, "m1444ee0065a6")}<Input name="sortOrder" type="number" defaultValue={values.sortOrder} />
        </label>
        <label className="flex items-center gap-2.5 self-end rounded-[12px] border border-gray-200/80 bg-gray-50/80 px-3.5 py-2.5 text-sm font-medium text-gray-700 dark:border-white/8 dark:bg-white/[0.03] dark:text-gray-200">
          <input
            type="checkbox"
            name="indexable"
            defaultChecked={values.indexable}
            className="size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/30 dark:border-gray-600 dark:bg-gray-900"
          />
          {copy(locale, "m1a11961c681e")}</label>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-5 dark:border-white/8">
        <Button type="submit" size="lg" disabled={loading}>
          {loading ? "…" : topicId ? copy(locale, "m08545fb67811") : copy(locale, "m15802062d864")}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={() => router.push("/topics")}
        >
          {copy(locale, "m972515c439c7")}</Button>
      </div>
    </form>
  );
}
