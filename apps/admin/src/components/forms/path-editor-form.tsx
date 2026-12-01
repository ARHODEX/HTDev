"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";

export function PathEditorForm({
  pathId,
  initial,
}: {
  pathId?: string;
  initial?: {
    slug: string;
    title: string;
    summary: string;
    published: boolean;
    sortOrder: string;
  };
}) {
  const locale = useLocale();

  const router = useRouter();
  const values = {
    slug: "",
    title: "",
    summary: "",
    published: false,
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
      const payload = {
        slug: String(form.get("slug") || "").trim(),
        title: String(form.get("title") || "").trim(),
        summary: String(form.get("summary") || "").trim() || null,
        published: form.get("published") === "on",
        sortOrder: Number(form.get("sortOrder") || 0),
      };
      const saved = await authFetch<{ id: string }>(
        pathId ? `/api/admin/paths/${pathId}` : "/api/admin/paths",
        { method: pathId ? "PATCH" : "POST", body: JSON.stringify(payload) },
      );
      router.push(pathId ? `/paths/${pathId}` : `/paths/${saved.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "ma59b4c6cf930"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? <p className="text-sm text-error-600">{error}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          {copy(locale, "m1a9bdb20dee4")}<Input name="title" defaultValue={values.title} required />
        </label>
        <label className="space-y-1 text-sm">
          {copy(locale, "ma5df06bf169d")}<Input name="slug" dir="ltr" defaultValue={values.slug} required />
        </label>
        <label className="col-span-full space-y-1 text-sm">
          {copy(locale, "m133bc3507ca3")}<Textarea name="summary" defaultValue={values.summary} rows={3} />
        </label>
        <label className="space-y-1 text-sm">
          {copy(locale, "m1444ee0065a6")}<Input name="sortOrder" type="number" defaultValue={values.sortOrder} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="published" defaultChecked={values.published} />
          {copy(locale, "m082d672dafc4")}</label>
      </div>
      <Button type="submit" disabled={loading}>
        {copy(locale, "m08545fb67811")}</Button>
    </form>
  );
}