"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { FormEvent, useEffect, useState } from "react";
import { withAdminPermission } from "@/components/dxc/admin-access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";

export type CourseNoteRow = {
  id: string;
  body: string;
  courseId: string | null;
  sortOrder: number;
  published: boolean;
  scope: "global" | "course";
};

type Draft = {
  body: string;
  sortOrder: string;
  published: boolean;
};

const EMPTY: Draft = { body: "", sortOrder: "0", published: true };

function CourseNotesEditorContent({
  courseId = null,
  title,
  hint,
}: {
  /** `null` → global notes for all courses. */
  courseId?: string | null;
  title: string;
  hint?: string;
}) {
  const locale = useLocale();

  const scope = courseId ? "course" : "global";
  const [notes, setNotes] = useState<CourseNoteRow[]>([]);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [booting, setBooting] = useState(true);

  async function load() {
    setBooting(true);
    setError(null);
    try {
      const qs = courseId
        ? `?scope=course&courseId=${encodeURIComponent(courseId)}`
        : "?scope=global";
      const rows = await authFetch<CourseNoteRow[]>(
        `/api/admin/cms/course-notes${qs}`,
      );
      setNotes(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m0115567472e8"));
    } finally {
      setBooting(false);
    }
  }

  const [previousCourseId, setPreviousCourseId] =
    useState(courseId);

  if (previousCourseId !== courseId) {
    setPreviousCourseId(courseId);
    setBooting(true);
    setNotes([]);
    setError(null);
    setEditingId(null);
    setDraft(EMPTY);
  }

  useEffect(() => {
    const controller = new AbortController();

    const qs = courseId
      ? `?scope=course&courseId=${encodeURIComponent(courseId)}`
      : "?scope=global";

    void authFetch<CourseNoteRow[]>(
      `/api/admin/cms/course-notes${qs}`,
      { signal: controller.signal },
    )
      .then((rows) => {
        if (!controller.signal.aborted) setNotes(rows);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error
            ? err.message
            : copy(locale, "m0115567472e8"));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setBooting(false);
        }
      });

    return () => controller.abort();
  }, [courseId]);

  function startEdit(note: CourseNoteRow) {
    setEditingId(note.id);
    setDraft({
      body: note.body,
      sortOrder: String(note.sortOrder),
      published: note.published,
    });
    setError(null);
  }

  function resetDraft() {
    setEditingId(null);
    setDraft(EMPTY);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload = {
        body: draft.body.trim(),
        sortOrder: Number(draft.sortOrder || 0),
        published: draft.published,
        courseId: courseId ?? null,
      };
      if (editingId) {
        await authFetch(`/api/admin/cms/course-notes/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await authFetch("/api/admin/cms/course-notes", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      resetDraft();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "me7cdbfda9c5a"));
    } finally {
      setLoading(false);
    }
  }

  async function removeNote(id: string) {
    if (!window.confirm(copy(locale, "m98ec2033adb8"))) return;
    setLoading(true);
    setError(null);
    try {
      await authFetch(`/api/admin/cms/course-notes/${id}`, {
        method: "DELETE",
      });
      if (editingId === id) resetDraft();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "meb1ffd80dd29"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-medium text-gray-800 dark:text-white/90">
            {title}
          </h3>
          {hint ? (
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {hint}
            </p>
          ) : null}
        </div>
        <span className="inline-flex items-center rounded-full border border-gray-200 px-3 py-1 text-theme-xs font-medium text-gray-600 dark:border-gray-700 dark:text-gray-300">
          {scope === "global" ? copy(locale, "m7710e3d7222f") : copy(locale, "maa604260da5e")}
        </span>
      </div>

      {error ? (
        <p className="rounded-xl border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
          {error}
        </p>
      ) : null}

      {booting ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {copy(locale, "m51617f693972")}</p>
      ) : notes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-200 px-4 py-6 text-center text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
          {copy(locale, "m8a0b7613228b")}</p>
      ) : (
        <ul className="space-y-3">
          {notes.map((note) => (
            <li
              key={note.id}
              className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-gray-50/40 px-4 py-3 sm:flex-row sm:items-start sm:justify-between dark:border-gray-800 dark:bg-white/[0.02]"
            >
              <div>
                <p className="text-sm text-gray-800 dark:text-white/90">
                  {note.body}
                </p>
                <p className="mt-1 text-theme-xs text-gray-500 dark:text-gray-400">
                  {copy(locale, "m1444ee0065a6")}{note.sortOrder.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                  {" · "}
                  {note.published ? copy(locale, "m5c58e7b3bf56") : copy(locale, "m7d739ea1cc07")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => startEdit(note)}
                  disabled={loading}
                >
                  {copy(locale, "mac60ae7a6877")}</Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => void removeNote(note.id)}
                  disabled={loading}
                >
                  {copy(locale, "m2d2bbdc2d694")}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form
        className="space-y-3 rounded-2xl border border-gray-200 p-4 dark:border-gray-800"
        onSubmit={onSubmit}
      >
        <h3 className="text-sm font-medium text-gray-800 dark:text-white/90">
          {editingId ? copy(locale, "m8a914dbd58ea") : copy(locale, "m9dff83bbb206")}
        </h3>
        <label className="block text-sm text-gray-700 dark:text-gray-300">
          <span className="mb-1.5 block text-theme-xs font-medium text-gray-600 dark:text-gray-400">
            {copy(locale, "mf6864ff0d69f")}</span>
          <Textarea
            id={`note-body-${scope}`}
            name="body"
            rows={3}
            value={draft.body}
            onChange={(e) =>
              setDraft((d) => ({ ...d, body: e.target.value }))
            }
            required
            maxLength={1000}
          />
          <span className="mt-1 block text-theme-xs text-gray-500 dark:text-gray-400">
            {copy(locale, "m219c80f85308")}</span>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm text-gray-700 dark:text-gray-300">
            <span className="mb-1.5 block text-theme-xs font-medium text-gray-600 dark:text-gray-400">
              {copy(locale, "m1444ee0065a6")}</span>
            <Input
              id={`note-sort-${scope}`}
              name="sortOrder"
              value={draft.sortOrder}
              onChange={(e) =>
                setDraft((d) => ({ ...d, sortOrder: e.target.value }))
              }
            />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={draft.published}
              onChange={(e) =>
                setDraft((d) => ({ ...d, published: e.target.checked }))
              }
              className="size-4 rounded border-gray-300"
            />
            {copy(locale, "m581c28495c10")}</label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={loading}>
            {editingId ? copy(locale, "m36ed0c520871") : copy(locale, "m8cd6e69b8726")}
          </Button>
          {editingId ? (
            <Button type="button" variant="outline" onClick={resetDraft}>
              {copy(locale, "m106dfb4e0f62")}</Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}

export const CourseNotesEditor = withAdminPermission(
  CourseNotesEditorContent,
  "cms.manage",
);
