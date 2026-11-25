"use client";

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
      setError(err instanceof Error ? err.message : "ذخیره گام ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? <p className="text-sm text-error-600">{error}</p> : null}
      <label className="block space-y-1 text-sm">
        عنوان
        <Input name="title" defaultValue={values.title} required />
      </label>
      <label className="block space-y-1 text-sm">
        خلاصه
        <Textarea name="summary" defaultValue={values.summary} rows={3} />
      </label>
      <label className="block space-y-1 text-sm">
        ترتیب
        <Input name="sortOrder" type="number" defaultValue={values.sortOrder} />
      </label>
      <Button type="submit" disabled={loading}>
        ذخیره
      </Button>
    </form>
  );
}