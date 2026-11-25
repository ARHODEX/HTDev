"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";

type CategoryOption = { id: string; title: string };

export function CourseEditorForm({
  courseId,
  categories,
  initial,
}: {
  courseId?: string;
  categories: CategoryOption[];
  initial?: Record<string, string | boolean | number>;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const v = (key: string, fallback = "") =>
    initial?.[key] != null ? String(initial[key]) : fallback;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setLoading(true);
    setError(null);
    try {
      const body = {
        slug: String(form.get("slug") || "").trim(),
        title: String(form.get("title") || "").trim(),
        summary: String(form.get("summary") || "").trim() || null,
        description: String(form.get("description") || "").trim() || null,
        categoryId: String(form.get("categoryId") || "").trim() || null,
        publicationStatus: String(form.get("publicationStatus") || "DRAFT"),
        offerKind: String(form.get("offerKind") || "COMING_SOON"),
        priceToman: Number(form.get("priceToman") || 0),
        instructorName: String(form.get("instructorName") || "").trim() || null,
        sortOrder: Number(form.get("sortOrder") || 0),
        featured: form.get("featured") === "on",
      };
      const saved = await authFetch<{ id: string }>(
        courseId ? `/api/admin/courses/${courseId}` : "/api/admin/courses",
        { method: courseId ? "PATCH" : "POST", body: JSON.stringify(body) },
      );
      router.push(`/courses/${courseId ?? saved.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره دوره ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? <p className="text-sm text-error-600">{error}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">
          عنوان
          <Input name="title" defaultValue={v("title")} required className="mt-1" />
        </label>
        <label className="text-sm">
          اسلاگ
          <Input name="slug" dir="ltr" defaultValue={v("slug")} required className="mt-1" />
        </label>
        <label className="text-sm">
          دسته
          <select
            name="categoryId"
            defaultValue={v("categoryId")}
            className="mt-1 h-10 w-full rounded-lg border px-3"
          >
            <option value="">—</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          مدرس (نمایشی)
          <Input name="instructorName" defaultValue={v("instructorName")} className="mt-1" />
        </label>
        <label className="text-sm">
          انتشار
          <select
            name="publicationStatus"
            defaultValue={v("publicationStatus", "DRAFT")}
            className="mt-1 h-10 w-full rounded-lg border px-3"
          >
            <option value="DRAFT">پیش‌نویس</option>
            <option value="PUBLISHED">منتشرشده</option>
            <option value="UNPUBLISHED">برداشته‌شده</option>
            <option value="ARCHIVED">بایگانی</option>
          </select>
        </label>
        <label className="text-sm">
          پیشنهاد
          <select
            name="offerKind"
            defaultValue={v("offerKind", "COMING_SOON")}
            className="mt-1 h-10 w-full rounded-lg border px-3"
          >
            <option value="PAID">پولی</option>
            <option value="FREE">رایگان</option>
            <option value="PRE_SALE">پیش‌فروش</option>
            <option value="COMING_SOON">به‌زودی</option>
          </select>
        </label>
        <label className="text-sm">
          قیمت (تومان)
          <Input name="priceToman" type="number" defaultValue={v("priceToman", "0")} className="mt-1" />
        </label>
        <label className="text-sm">
          ترتیب
          <Input name="sortOrder" type="number" defaultValue={v("sortOrder", "0")} className="mt-1" />
        </label>
        <label className="col-span-full text-sm">
          خلاصه
          <Textarea name="summary" defaultValue={v("summary")} rows={2} className="mt-1" />
        </label>
        <label className="col-span-full text-sm">
          توضیح
          <Textarea name="description" defaultValue={v("description")} rows={4} className="mt-1" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="featured" defaultChecked={Boolean(initial?.featured)} />
          ویژه
        </label>
      </div>
      <Button type="submit" disabled={loading}>
        {courseId ? "ذخیره دوره" : "ایجاد دوره"}
      </Button>
    </form>
  );
}