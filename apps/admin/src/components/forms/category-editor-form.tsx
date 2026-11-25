"use client";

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
      setError(err instanceof Error ? err.message : "ذخیره دسته ناموفق بود.");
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
          <span>عنوان</span>
          <Input name="title" defaultValue={values.title} required />
        </label>
        <label className="space-y-1 text-sm">
          <span>اسلاگ</span>
          <Input name="slug" dir="ltr" defaultValue={values.slug} required />
        </label>
        <label className="col-span-full space-y-1 text-sm">
          <span>خلاصه</span>
          <Textarea name="summary" defaultValue={values.summary} rows={3} />
        </label>
        <label className="space-y-1 text-sm">
          <span>ترتیب</span>
          <Input
            name="sortOrder"
            type="number"
            defaultValue={values.sortOrder}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={loading}>
          {categoryId ? "ذخیره دسته" : "ایجاد دسته"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/categories")}>
          بازگشت
        </Button>
      </div>
    </form>
  );
}