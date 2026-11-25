"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";
import type { TopicOption } from "@/lib/admin-topic-options";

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
      setError(err instanceof Error ? err.message : "ذخیره تاپیک ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? (
        <p className="rounded-lg border border-error-200 bg-error-50 px-3 py-2 text-sm text-error-700">
          {error}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          نام
          <Input name="name" defaultValue={values.name} required />
        </label>
        <label className="space-y-1 text-sm">
          اسلاگ
          <Input name="slug" dir="ltr" defaultValue={values.slug} required />
        </label>
        <label className="col-span-full space-y-1 text-sm">
          توضیح
          <Textarea name="description" defaultValue={values.description} rows={3} />
        </label>
        <label className="space-y-1 text-sm">
          والد
          <select
            name="parentTopicId"
            defaultValue={values.parentTopicId}
            className="h-10 w-full rounded-lg border border-gray-200 px-3"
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
        <label className="space-y-1 text-sm">
          وضعیت
          <select
            name="status"
            defaultValue={values.status}
            className="h-10 w-full rounded-lg border border-gray-200 px-3"
          >
            <option value="DRAFT">پیش‌نویس</option>
            <option value="PUBLISHED">منتشرشده</option>
            <option value="ARCHIVED">بایگانی</option>
          </select>
        </label>
        <label className="space-y-1 text-sm">
          ترتیب
          <Input name="sortOrder" type="number" defaultValue={values.sortOrder} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="indexable"
            defaultChecked={values.indexable}
          />
          قابل ایندکس
        </label>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={loading}>
          {topicId ? "ذخیره" : "ایجاد"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/topics")}>
          بازگشت
        </Button>
      </div>
    </form>
  );
}