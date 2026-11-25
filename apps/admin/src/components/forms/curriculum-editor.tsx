"use client";

import { FormEvent, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { withAdminPermission } from "@/components/dxc/admin-access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ChevronDownIcon } from "@/icons";
import { authFetch } from "@/lib/api-client";
import type { AdminCourseDraft } from "@/lib/admin";

type Lesson = AdminCourseDraft["modules"][number]["lessons"][number];
type Module = AdminCourseDraft["modules"][number];

const MAX_VIDEO_BYTES = 150 * 1024 * 1024;

function CurriculumEditorContent({ course }: { course: AdminCourseDraft }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [editingModule, setEditingModule] = useState<string | null>(null);
  const [editingLesson, setEditingLesson] = useState<string | null>(null);
  const [draftKey, setDraftKey] = useState(0);

  async function run(task: () => Promise<unknown>) {
    setError(null);
    setLoading(true);
    try {
      await task();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "عملیات سرفصل ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  function addModule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void run(async () => {
      await authFetch(`/api/admin/courses/${course.id}/modules`, {
        method: "POST",
        body: JSON.stringify({
          title: String(data.get("title") || "").trim(),
          summary: String(data.get("summary") || "").trim() || null,
          sortOrder: Number(data.get("sortOrder") || course.modules.length + 1),
        }),
      });
      form.reset();
    });
  }

  function saveModule(moduleId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(async () => {
      await authFetch(`/api/admin/modules/${moduleId}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: String(data.get("title") || "").trim(),
          summary: String(data.get("summary") || "").trim() || null,
          sortOrder: Number(data.get("sortOrder") || 0),
        }),
      });
      setEditingModule(null);
    });
  }

  function removeModule(mod: Module) {
    if (!window.confirm(`سرفصل «${mod.title}» و جلسه‌هایش حذف شوند؟`)) return;
    void run(() =>
      authFetch(`/api/admin/modules/${mod.id}`, { method: "DELETE" }),
    );
  }

  function addLesson(moduleId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    void run(async () => {
      await authFetch(`/api/admin/courses/${course.id}/lessons`, {
        method: "POST",
        body: JSON.stringify(lessonPayload(new FormData(form), moduleId)),
      });
      form.reset();
      setDraftKey((key) => key + 1);
    });
  }

  function saveLesson(lesson: Lesson, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const moduleId = lesson.moduleId;
    if (!moduleId) return;
    void run(async () => {
      await authFetch(`/api/admin/lessons/${lesson.id}`, {
        method: "PATCH",
        body: JSON.stringify(
          lessonPayload(new FormData(event.currentTarget), moduleId),
        ),
      });
      setEditingLesson(null);
    });
  }

  function removeLesson(lesson: Lesson) {
    if (!window.confirm(`جلسه «${lesson.title}» حذف شود؟`)) return;
    void run(() =>
      authFetch(`/api/admin/lessons/${lesson.id}`, { method: "DELETE" }),
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        سرفصل برای همهٔ دوره‌ها نمایش داده می‌شود. اگر دوره روی اسپات‌پلیر باشد،
        ویدیوی اصلی آنجا پخش می‌شود؛ فقط برای جلسه‌های «پیش‌نمایش» می‌توانید
        ویدیوی کوتاه روی سایت بگذارید.
      </p>

      {error ? (
        <p className="rounded-xl border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
          {error}
        </p>
      ) : null}

      {course.modules.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          هنوز سرفصلی ثبت نشده است.
        </p>
      ) : (
        <ol className="space-y-4">
          {course.modules.map((mod) => (
            <li
              key={mod.id}
              className="rounded-2xl border border-gray-200 bg-gray-50/40 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
            >
              {editingModule === mod.id ? (
                <form
                  className="grid gap-3 sm:grid-cols-2"
                  onSubmit={(event) => saveModule(mod.id, event)}
                >
                  <FieldLabel label="عنوان سرفصل">
                    <Input
                      name="title"
                      defaultValue={mod.title}
                      required
                    />
                  </FieldLabel>
                  <FieldLabel label="ترتیب">
                    <Input
                      name="sortOrder"
                      type="number"
                      defaultValue={String(mod.sortOrder)}
                    />
                  </FieldLabel>
                  <FieldLabel label="خلاصه سرفصل" className="sm:col-span-2">
                    <Textarea
                      name="summary"
                      rows={2}
                      defaultValue={mod.summary ?? ""}
                    />
                  </FieldLabel>
                  <div className="flex flex-wrap gap-2 sm:col-span-2">
                    <Button type="submit" disabled={loading}>
                      ذخیره سرفصل
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEditingModule(null)}
                    >
                      انصراف
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-medium text-gray-800 dark:text-white/90">
                      {mod.title}
                    </p>
                    {mod.summary ? (
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                        {mod.summary}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={loading}
                      onClick={() => setEditingModule(mod.id)}
                    >
                      ویرایش سرفصل
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={loading}
                      onClick={() => removeModule(mod)}
                    >
                      حذف سرفصل
                    </Button>
                  </div>
                </div>
              )}

              <details className="group mt-4 rounded-xl border border-gray-200 bg-white open:pb-3 dark:border-gray-800 dark:bg-gray-900/40">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm marker:content-none [&::-webkit-details-marker]:hidden">
                  <ChevronDownIcon
                    aria-hidden
                    className="size-4 shrink-0 text-gray-500 transition-transform duration-200 group-open:rotate-180 dark:text-gray-400"
                  />
                  <span className="shrink-0 font-medium text-gray-800 dark:text-white/90">
                    {mod.lessons.length.toLocaleString("fa-IR")}{" "}
                    جلسه
                  </span>
                  <span className="min-w-0 text-gray-500 dark:text-gray-400">
                    نمایش و مدیریت جلسه‌ها
                  </span>
                </summary>
                <ul className="space-y-3 border-t border-gray-100 px-4 pt-3 dark:border-gray-800">
                  {mod.lessons.map((lesson) => (
                    <li
                      key={lesson.id}
                      className="rounded-xl border border-gray-100 px-3 py-3 dark:border-gray-800"
                    >
                      {editingLesson === lesson.id ? (
                        <form
                          className="space-y-3"
                          onSubmit={(event) => saveLesson(lesson, event)}
                        >
                          <LessonFields
                            idPrefix={`edit-${lesson.id}`}
                            title={lesson.title}
                            summary={lesson.summary ?? ""}
                            sortOrder={String(lesson.sortOrder)}
                            minutes={
                              lesson.durationMinutes == null
                                ? ""
                                : String(lesson.durationMinutes)
                            }
                            isPreview={lesson.isPreview}
                            video={lesson.videoAsset ?? ""}
                          />
                          <div className="flex flex-wrap gap-2">
                            <Button type="submit" disabled={loading}>
                              ذخیره جلسه
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setEditingLesson(null)}
                            >
                              انصراف
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-sm text-gray-700 dark:text-gray-300">
                            {lesson.title}
                            {lesson.isPreview ? (
                              <em className="ms-1 not-italic text-brand-500">
                                پیش‌نمایش
                              </em>
                            ) : null}
                            {lesson.durationMinutes != null
                              ? ` · ${lesson.durationMinutes.toLocaleString("fa-IR")} دقیقه`
                              : ""}
                            {lesson.videoAsset
                              ? " · ویدیوی سایت"
                              : " · بدون ویدیوی سایت"}
                            {lesson.playbackProvider === "SPOTPLAYER"
                              ? " · اسپات‌پلیر"
                              : null}
                            {lesson.playbackProvider === "DX_VOD"
                              ? " · DX VOD"
                              : null}
                            {lesson.progressiveUnmigrated ||
                            lesson.playbackProvider === "SITE_PROGRESSIVE" ? (
                              <em className="ms-1 not-italic text-amber-600 dark:text-amber-400">
                                progressive قدیمی · مهاجرت‌نشده
                              </em>
                            ) : null}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={loading}
                              onClick={() => setEditingLesson(lesson.id)}
                            >
                              ویرایش
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={loading}
                              onClick={() => removeLesson(lesson)}
                            >
                              حذف
                            </Button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>

                <form
                  className="mt-3 space-y-3 border-t border-gray-100 px-4 pt-3 dark:border-gray-800"
                  onSubmit={(event) => addLesson(mod.id, event)}
                >
                  <h3 className="text-sm font-medium text-gray-800 dark:text-white/90">
                    جلسه جدید
                  </h3>
                  <LessonFields
                    key={`${mod.id}-${draftKey}`}
                    idPrefix={`new-${mod.id}-${draftKey}`}
                    title=""
                    summary=""
                    sortOrder={String(mod.lessons.length + 1)}
                    minutes=""
                    isPreview={false}
                    video=""
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={loading}
                  >
                    افزودن جلسه
                  </Button>
                </form>
              </details>
            </li>
          ))}
        </ol>
      )}

      <form
        className="grid gap-3 rounded-2xl border border-dashed border-gray-200 p-4 sm:grid-cols-2 dark:border-gray-800"
        onSubmit={addModule}
      >
        <h3 className="text-sm font-medium text-gray-800 sm:col-span-2 dark:text-white/90">
          سرفصل جدید
        </h3>
        <FieldLabel label="عنوان سرفصل">
          <Input name="title" required />
        </FieldLabel>
        <FieldLabel label="ترتیب">
          <Input
            name="sortOrder"
            type="number"
            defaultValue={String(course.modules.length + 1)}
          />
        </FieldLabel>
        <FieldLabel label="خلاصه سرفصل" className="sm:col-span-2">
          <Textarea name="summary" rows={2} />
        </FieldLabel>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={loading}>
            افزودن سرفصل
          </Button>
        </div>
      </form>
    </div>
  );
}

function FieldLabel({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block text-sm text-gray-700 dark:text-gray-300 ${className ?? ""}`}>
      <span className="mb-1.5 block text-theme-xs font-medium text-gray-600 dark:text-gray-400">
        {label}
      </span>
      {children}
    </label>
  );
}

function LessonFields({
  idPrefix,
  title,
  summary,
  sortOrder,
  minutes,
  isPreview,
  video,
}: {
  idPrefix: string;
  title: string;
  summary: string;
  sortOrder: string;
  minutes: string;
  isPreview: boolean;
  video: string;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FieldLabel label="عنوان جلسه">
        <Input
          id={`${idPrefix}-title`}
          name="title"
          defaultValue={title}
          required
        />
      </FieldLabel>
      <FieldLabel label="ترتیب">
        <Input
          id={`${idPrefix}-order`}
          name="sortOrder"
          type="number"
          defaultValue={sortOrder}
        />
      </FieldLabel>
      <FieldLabel label="خلاصه" className="sm:col-span-2">
        <Textarea
          id={`${idPrefix}-summary`}
          name="summary"
          rows={2}
          defaultValue={summary}
        />
      </FieldLabel>
      <FieldLabel label="دقیقه (از ویدیو)">
        <Input
          id={`${idPrefix}-minutes`}
          name="durationMinutes"
          type="number"
          min={0}
          defaultValue={minutes}
        />
      </FieldLabel>
      <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-700 dark:text-gray-300">
        <input
          type="checkbox"
          name="isPreview"
          defaultChecked={isPreview}
          className="size-4 rounded border-gray-300"
        />
        پیش‌نمایش عمومی
      </label>
      <div className="sm:col-span-2">
        <VideoSource
          inputId={`${idPrefix}-video`}
          initial={video}
          durationInputId={`${idPrefix}-minutes`}
        />
        <p className="mt-2 text-theme-xs text-gray-500 dark:text-gray-400">
          مدت جلسه از متادیتای ویدیوی بارگذاری‌شده گرفته می‌شود. ویدیوی سایت
          اختیاری است؛ برای دوره‌های اسپات‌پلیر فقط جلسات پیش‌نمایش روی سایت
          پخش می‌شوند.
        </p>
      </div>
    </div>
  );
}

function VideoSource({
  inputId,
  initial,
  durationInputId,
}: {
  inputId: string;
  initial: string;
  durationInputId: string;
}) {
  const [link, setLink] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function upload(file: File) {
    if (file.size <= 0 || file.size > MAX_VIDEO_BYTES) {
      setNote("حجم ویدیو باید کمتر از ۱۵۰ مگابایت باشد.");
      return;
    }
    const body = new FormData();
    body.set("file", file);
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/admin/uploads/lesson-video", {
        method: "POST",
        body,
      });
      const data = (await res.json()) as {
        url?: string;
        durationMinutes?: number | null;
        message?: string;
      };
      if (!res.ok || !data.url) {
        throw new Error(data.message || "بارگذاری ویدیو ناموفق بود.");
      }
      setLink(data.url);
      if (
        typeof data.durationMinutes === "number" &&
        Number.isFinite(data.durationMinutes) &&
        data.durationMinutes > 0
      ) {
        const minutesInput = document.getElementById(
          durationInputId,
        ) as HTMLInputElement | null;
        if (minutesInput) {
          minutesInput.value = String(data.durationMinutes);
        }
        setNote(
          `فایل بارگذاری شد · مدت از ویدیو: ${data.durationMinutes.toLocaleString("fa-IR")} دقیقه. ذخیره جلسه را بزنید.`,
        );
      } else {
        setNote(
          "فایل بارگذاری شد. ذخیره جلسه را بزنید تا روی سرفصل بنشیند.",
        );
      }
    } catch (err) {
      setNote(
        err instanceof Error ? err.message : "بارگذاری ویدیو ناموفق بود.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <FieldLabel label="ویدیوی سایت (اختیاری)">
        <Input
          id={inputId}
          name="videoAsset"
          dir="ltr"
          value={link}
          placeholder="خالی بگذارید اگر فقط اسپات‌پلیر است — یا لینک mp4"
          onChange={(event) => setLink(event.target.value)}
        />
      </FieldLabel>
      <label className="flex cursor-pointer flex-col gap-1 rounded-xl border border-dashed border-gray-200 px-3 py-2 text-sm text-gray-600 dark:border-gray-700 dark:text-gray-400">
        <span>
          {busy
            ? "در حال بارگذاری…"
            : "یا فایل mp4، webm یا ogg را بارگذاری کنید"}
        </span>
        <input
          type="file"
          accept="video/mp4,video/webm,video/ogg,.mp4,.webm,.ogg"
          disabled={busy}
          className="text-theme-xs"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }}
        />
      </label>
      {note ? (
        <p className="text-theme-xs text-gray-500 dark:text-gray-400">{note}</p>
      ) : null}
    </div>
  );
}

function lessonPayload(data: FormData, moduleId: string) {
  const minutes = String(data.get("durationMinutes") || "").trim();
  return {
    moduleId,
    title: String(data.get("title") || "").trim(),
    summary: String(data.get("summary") || "").trim() || null,
    sortOrder: Number(data.get("sortOrder") || 0),
    durationMinutes: minutes ? Number(minutes) : null,
    isPreview: data.get("isPreview") === "on",
    videoAsset: String(data.get("videoAsset") || "").trim(),
  };
}

export const CurriculumEditor = withAdminPermission(
  CurriculumEditorContent,
  "courses.write",
);
