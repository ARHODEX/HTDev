"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";

export function PathStepEditorForm({
  pathId,
  stepId,
  initial,
}: {
  pathId: string;
  stepId?: string;
  initial?: { title: string; summary: string; sortOrder: string };
}) {
  const locale = useLocale();

  const router = useRouter();
  const values = {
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
        stepId
          ? `/api/admin/paths/${pathId}/steps/${stepId}`
          : `/api/admin/paths/${pathId}/steps`,
        {
          method: stepId ? "PATCH" : "POST",
          body: JSON.stringify({
            title: String(form.get("title") || "").trim(),
            summary: String(form.get("summary") || "").trim() || null,
            sortOrder: Number(form.get("sortOrder") || 0),
          }),
        },
      );
      router.push(`/paths/${pathId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m8a20eed640e5"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? <p className="text-sm text-error-600">{error}</p> : null}
      <label className="block space-y-1 text-sm">
        {copy(locale, "m1a9bdb20dee4")}<Input name="title" defaultValue={values.title} required />
      </label>
      <label className="block space-y-1 text-sm">
        {copy(locale, "m133bc3507ca3")}<Textarea name="summary" defaultValue={values.summary} rows={3} />
      </label>
      <label className="block space-y-1 text-sm">
        {copy(locale, "m1444ee0065a6")}<Input name="sortOrder" type="number" defaultValue={values.sortOrder} />
      </label>
      <Button type="submit" disabled={loading}>
        {copy(locale, "m08545fb67811")}</Button>
    </form>
  );
}