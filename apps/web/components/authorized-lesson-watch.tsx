"use client";

import { useEffect, useState } from "react";
import { Button, Dialog } from "@zharfa/ui";
import { DxVodPlayer } from "./dx-vod-player";

type PlaybackSelection =
  | {
      playbackKind: "SITE_PROGRESSIVE";
      src: string;
      courseId: string;
      lessonId: string;
    }
  | {
      playbackKind: "DX_VOD";
      courseId: string;
      lessonId: string;
      videoAssetId: string;
    };

/**
 * Single website entry for lesson/preview watch.
 * Fetches backend-authorized playback selection, then mounts the canonical DxVodPlayer.
 */
export function AuthorizedLessonWatch({
  courseSlug,
  lessonId,
  title,
  completed,
}: {
  courseSlug: string;
  lessonId: string;
  title: string;
  /** Optional syllabus hint from course progress summary. */
  completed?: boolean;
}) {
  const [selection, setSelection] = useState<PlaybackSelection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/catalog/courses/${encodeURIComponent(courseSlug)}/lessons/${encodeURIComponent(lessonId)}/playback`,
          { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(10_000) },
        );
        if (!res.ok) {
          if (!cancelled) {
            const payload = (await res.json().catch(() => null)) as {
              message?: string;
            } | null;
            const msg = payload?.message?.trim();
            setError(
              msg?.includes("ثبت‌نام")
                ? "ابتدا ثبت‌نام رایگان دوره را انجام دهید."
                : "پخش در دسترس نیست.",
            );
          }
          return;
        }
        const data = (await res.json()) as {
          playbackKind?: string;
          src?: string;
          courseId?: string;
          lessonId?: string;
          videoAssetId?: string;
        };
        if (cancelled) return;

        if (data.playbackKind === "DX_VOD") {
          if (
            !data.courseId?.trim() ||
            !data.lessonId?.trim() ||
            !data.videoAssetId?.trim()
          ) {
            setError("پخش در دسترس نیست.");
            return;
          }
          setSelection({
            playbackKind: "DX_VOD",
            courseId: data.courseId,
            lessonId: data.lessonId,
            videoAssetId: data.videoAssetId,
          });
          return;
        }

        if (data.playbackKind === "SITE_PROGRESSIVE") {
          const src = data.src?.trim();
          const courseId = data.courseId?.trim();
          const lid = data.lessonId?.trim() || lessonId;
          if (!src || !courseId) {
            setError("پخش در دسترس نیست.");
            return;
          }
          // Client never invents media paths — only accept backend `/media/...`.
          if (
            !src.startsWith("/media/covers/") &&
            !src.startsWith("/media/lessons/")
          ) {
            setError("پخش در دسترس نیست.");
            return;
          }
          setSelection({
            playbackKind: "SITE_PROGRESSIVE",
            src,
            courseId,
            lessonId: lid,
          });
          return;
        }

        setError("پخش در دسترس نیست.");
      } catch {
        if (!cancelled) setError("پخش در دسترس نیست.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [courseSlug, lessonId, attempt]);

  if (error) return <span className="syllabus__spot" role="status">{error} <button type="button" onClick={() => { setError(null); setSelection(null); setAttempt(value => value + 1); }}>بررسی دوباره دسترسی پخش</button></span>;
  if (!selection) {
    return <span className="syllabus__spot">در حال آماده‌سازی…</span>;
  }

  return (
    <span className="syllabus__watch-wrap">
      {completed ? (
        <em className="syllabus__done" title="تکمیل‌شده">
          تکمیل
        </em>
      ) : null}
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        مشاهده
      </Button>
      <Dialog
        open={open}
        title={title}
        indexLabel={<span className="disinab-dialog__badge">پخش</span>}
        footnote={null}
        cancelLabel="بستن"
        onCancel={() => setOpen(false)}
        className="lesson-dialog lesson-dialog--dx-vod disinab-dialog"
      >
        {/* Remount on close so session/progress cleanup always runs. */}
        {open ? (
          selection.playbackKind === "DX_VOD" ? (
            <DxVodPlayer
              mode="dx_vod"
              courseId={selection.courseId}
              lessonId={selection.lessonId}
              videoAssetId={selection.videoAssetId}
              title={title}
              onClose={() => setOpen(false)}
            />
          ) : (
            <DxVodPlayer
              mode="progressive"
              courseId={selection.courseId}
              lessonId={selection.lessonId}
              src={selection.src}
              title={title}
              onClose={() => setOpen(false)}
            />
          )
        ) : null}
      </Dialog>
    </span>
  );
}
