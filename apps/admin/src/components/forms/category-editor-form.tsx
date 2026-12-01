"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";

export function CategoryEditorForm({
  categoryId,
  initial,
}: {
  categoryId?: string;
  initial?: {
    slug: string;
    title: string;
    summary: string;
    sortOrder: string;
  };
}) {
  const locale = useLocale();

  const router = useRouter();
  const values = {
    slug: "",
    title: "",
    summary: "",
    sortOrder: "0",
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
      await authFetch(
        categoryId
          ? `/api/admin/categories/${categoryId}`
          : "/api/admin/categories",
        {
          method: categoryId ? "PATCH" : "POST",
          body: JSON.stringify({
            slug: String(form.get("slug") || "").trim(),
            title: String(form.get("title") || "").trim(),
            summary: String(form.get("summary") || "").trim() || null,
            sortOrder: Number(form.get("sortOrder") || 0),
          }),
        },
      );
      router.push("/categories");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m6dd7514f93dd"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? (
        <p className="rounded-lg border border-error-200 bg-error-50 px-3 py-2 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
          {error}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span>{copy(locale, "m1a9bdb20dee4")}</span>
          <Input name="title" defaultValue={values.title} required />
        </label>
        <label className="space-y-1 text-sm">
          <span>{copy(locale, "ma5df06bf169d")}</span>
          <Input name="slug" dir="ltr" defaultValue={values.slug} required />
        </label>
        <label className="col-span-full space-y-1 text-sm">
          <span>{copy(locale, "m133bc3507ca3")}</span>
          <Textarea name="summary" defaultValue={values.summary} rows={3} />
        </label>
        <label className="space-y-1 text-sm">
          <span>{copy(locale, "m1444ee0065a6")}</span>
          <Input
            name="sortOrder"
            type="number"
            defaultValue={values.sortOrder}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={loading}>
          {categoryId ? copy(locale, "mf157b56f2c7a") : copy(locale, "mc587d7f71237")}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/categories")}>
          {copy(locale, "m972515c439c7")}</Button>
      </div>
    </form>
  );
}