"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { MarkdownEditor } from "@/components/dxc/markdown-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

const selectClass =
  "dxc-native-select mt-1 h-[46px] w-full rounded-[8px] border border-line bg-surface-muted px-3.5 text-sm text-ink";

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
  const locale = useLocale();

  const router = useRouter();
  const v = (key: string, fallback = "") =>
    initial?.[key] != null ? String(initial[key]) : fallback;
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [description, setDescription] = useState(() => v("description"));
  const [step, setStep] = useState(0);
  const steps = [copy(locale, "m6f9c3e98017a"), copy(locale, "m2d4aba452b6e"), copy(locale, "m72a133dbd52e")] as const;

  function goNext() {
    const form = document.getElementById("course-wizard") as HTMLFormElement | null;
    if (!form) return;
    if (step === 0) {
      const title = String(new FormData(form).get("title") || "").trim();
      const slug = String(new FormData(form).get("slug") || "").trim();
      if (!title || !slug) {
        setError(copy(locale, "mfdbedfa22b3f"));
        return;
      }
    }
    setError(null);
    setStep((current) => Math.min(current + 1, steps.length - 1));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") || "").trim();
    const slug = String(form.get("slug") || "").trim();
    if (!title || !slug) {
      setError(copy(locale, "m383965f036c2"));
      setStep(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const body = {
        slug,
        title,
        summary: String(form.get("summary") || "").trim() || null,
        description: description.trim() || null,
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
      setError(err instanceof Error ? err.message : copy(locale, "m6365aa100dd4"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form id="course-wizard" className="space-y-4" onSubmit={onSubmit}>
      <ol className="flex flex-wrap gap-2" aria-label={copy(locale, "mbf4b5dd0c856")}>
        {steps.map((label, index) => {
          const active = index === step;
          return (
            <li key={label}>
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => {
                  if (courseId || index <= step) setStep(index);
                }}
                className={
                  active
                    ? "h-10 rounded-[8px] bg-brand-500 px-4 text-sm text-white"
                    : "h-10 rounded-[8px] bg-surface-muted px-4 text-sm text-ink"
                }
              >
                {index + 1}. {label}
              </button>
            </li>
          );
        })}
      </ol>
      {error ? <p className="text-sm text-error-600">{error}</p> : null}
      <div className={step === 0 ? "grid gap-4 sm:grid-cols-2" : "hidden"}>
        <label className="text-sm">
          {copy(locale, "m1a9bdb20dee4")}<Input name="title" defaultValue={v("title")} className="mt-1" />
        </label>
        <label className="text-sm">
          {copy(locale, "ma5df06bf169d")}<Input name="slug" dir="ltr" defaultValue={v("slug")} className="mt-1" />
        </label>
        <label className="text-sm">
          {copy(locale, "m2af70dbe2be2")}<select
            name="categoryId"
            defaultValue={v("categoryId")}
            className={selectClass}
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
          {copy(locale, "mf145a6ef931e")}<Input name="instructorName" defaultValue={v("instructorName")} className="mt-1" />
        </label>
      </div>
      <div className={step === 1 ? "grid gap-4 sm:grid-cols-2" : "hidden"}>
        <label className="text-sm">
          {copy(locale, "m40621f0fc8ff")}<select
            name="publicationStatus"
            defaultValue={v("publicationStatus", "DRAFT")}
            className={selectClass}
          >
            <option value="DRAFT">{copy(locale, "m7d739ea1cc07")}</option>
            <option value="PUBLISHED">{copy(locale, "m082d672dafc4")}</option>
            <option value="UNPUBLISHED">{copy(locale, "m845103377bf6")}</option>
            <option value="ARCHIVED">{copy(locale, "m5ac3e17b1057")}</option>
          </select>
        </label>
        <label className="text-sm">
          {copy(locale, "m17ce2758548f")}<select
            name="offerKind"
            defaultValue={v("offerKind", "COMING_SOON")}
            className={selectClass}
          >
            <option value="PAID">{copy(locale, "mf96c471485d2")}</option>
            <option value="FREE">{copy(locale, "m158973b33f2f")}</option>
            <option value="PRE_SALE">{copy(locale, "m99ee461f5480")}</option>
            <option value="COMING_SOON">{copy(locale, "m9d45831bccf2")}</option>
          </select>
        </label>
        <label className="text-sm">
          {copy(locale, "m4a55e4f7ebb2")}<Input name="priceToman" type="number" defaultValue={v("priceToman", "0")} className="mt-1" />
        </label>
        <label className="text-sm">
          {copy(locale, "m1444ee0065a6")}<Input name="sortOrder" type="number" defaultValue={v("sortOrder", "0")} className="mt-1" />
        </label>
      </div>
      <div className={step === 2 ? "grid gap-4" : "hidden"}>
        <label className="text-sm">
          {copy(locale, "m133bc3507ca3")}<Textarea name="summary" defaultValue={v("summary")} rows={2} className="mt-1" />
        </label>
        <div className="col-span-full">
          <MarkdownEditor
            name="description"
            label={copy(locale, "md47dc50e87c9")}
            value={description}
            onChange={setDescription}
            rows={12}
            hint={copy(locale, "m81631335cbd1")}
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="featured" defaultChecked={Boolean(initial?.featured)} />
          {copy(locale, "md0931ea8a174")}</label>
      </div>
      <div className="flex flex-wrap gap-2">
        {step > 0 ? (
          <Button type="button" variant="outline" onClick={() => setStep((current) => current - 1)}>
            {copy(locale, "m13ed5af2a3f0")}</Button>
        ) : null}
        {step < steps.length - 1 ? (
          <Button type="button" onClick={goNext}>
            {copy(locale, "m751903bd4d20")}</Button>
        ) : (
          <Button type="submit" disabled={loading}>
            {loading ? "…" : courseId ? copy(locale, "m936a81b3ef56") : copy(locale, "mec04fbfb2541")}
          </Button>
        )}
      </div>
    </form>
  );
}