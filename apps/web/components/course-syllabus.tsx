"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import type { PublicCourseModule } from "../lib/catalog";
import {
  fetchCourseProgressSummary,
  type CourseProgressSummary,
} from "../lib/vod/progress-client";
import { AuthorizedLessonWatch } from "./authorized-lesson-watch";
import { DisinabPlate } from "./disinab";

export function CourseSyllabus({
  courseSlug,
  courseId,
  modules,
  isFree,
  spotPlayerProtected,
  authed = false,
  enrolled = false,
  loginHref,
}: {
  courseSlug: string;
  /** Opaque course id for progress summary (not required for guests). */
  courseId?: string;
  modules: PublicCourseModule[];
  isFree: boolean;
  spotPlayerProtected: boolean;
  /** Signed-in visitor (login affordances). */
  authed?: boolean;
  /**
   * Entitled student (FREE enrollment or PAID ownership).
   * Watch UI requires this — login alone is not enough for on-site / DX_VOD.
   */
  enrolled?: boolean;
  /** Login URL for free-course “ورود برای مشاهده”. */
  loginHref?: string;
}) {
  const [openIds, setOpenIds] = useState<Set<string>>(
    () => new Set(modules[0] ? [modules[0].id] : []),
  );
  const [summary, setSummary] = useState<CourseProgressSummary | null>(null);

  useEffect(() => {
    if (!enrolled || !courseId) {
      setSummary(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      const data = await fetchCourseProgressSummary(courseId);
      if (!cancelled) setSummary(data);
    })();
    return () => {
      cancelled = true;
    };
  }, [enrolled, courseId]);

  function toggle(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const completedSet = new Set(
    summary?.lessons.filter((l) => l.completed).map((l) => l.lessonId) ?? [],
  );

  const blurb = isFree
    ? enrolled
      ? "هر جلسه ویدیو دارد. با مشاهده همین‌جا پخش می‌شود؛ دانلود یکجا هم از کادر قیمت در دسترس است."
      : authed
        ? "سرفصل اینجاست. برای پخش ویدیوها ابتدا از کادر قیمت ثبت‌نام رایگان کنید."
        : "سرفصل اینجاست. برای مشاهدهٔ ویدیوها وارد حساب شوید."
    : spotPlayerProtected
      ? "سرفصل دوره اینجاست. ویدیوهای اصلی بعد از خرید در اسپات‌پلیر پخش می‌شوند؛ اگر جلسه‌ای پیش‌نمایش داشته باشد، همان را همین‌جا می‌بینید."
      : enrolled
        ? "هر جلسه ویدیو دارد. با مشاهده همین‌جا پخش می‌شود."
        : "سرفصل دوره اینجاست. پس از ثبت‌نام، پخش همین‌جا فعال می‌شود.";

  return (
    <DisinabPlate
      className="syllabus disinab-course-syllabus"
      aria-labelledby="curriculum"
    >
      <header className="syllabus__head">
        <h2 id="curriculum">سرفصل</h2>
        <p className="disinab__line">{blurb}</p>
        {summary && summary.totalLessons > 0 ? (
          <p className="syllabus__progress" aria-live="polite">
            پیشرفت دوره:{" "}
            {summary.percentComplete.toLocaleString("fa-IR")}٪ (
            {summary.completedLessons.toLocaleString("fa-IR")} از{" "}
            {summary.totalLessons.toLocaleString("fa-IR")} جلسه)
          </p>
        ) : null}
      </header>
      {modules.length === 0 ? (
        <p className="syllabus__empty">سرفصل هنوز منتشر نشده است.</p>
      ) : (
        <ol className="syllabus__modules">
          {modules.map((mod, moduleIndex) => {
            const open = openIds.has(mod.id);
            const panelId = `syllabus-panel-${mod.id}`;
            const buttonId = `syllabus-toggle-${mod.id}`;
            return (
              <li
                key={mod.id}
                className={open ? "is-open" : undefined}
                style={{ "--mod-i": moduleIndex } as CSSProperties}
              >
                <h3 className="syllabus__module-title">
                  <button
                    type="button"
                    id={buttonId}
                    className="syllabus__toggle"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => toggle(mod.id)}
                  >
                    <span className="syllabus__toggle-index" aria-hidden="true">
                      {(moduleIndex + 1).toLocaleString("fa-IR")}
                    </span>
                    <span className="syllabus__toggle-copy">
                      <span className="syllabus__toggle-name">{mod.title}</span>
                      <span className="syllabus__toggle-summary">
                        {mod.summary
                          ? mod.summary
                          : `${mod.lessons.length.toLocaleString("fa-IR")} درس`}
                      </span>
                    </span>
                    <span className="syllabus__chevron" aria-hidden="true" />
                  </button>
                </h3>
                <ol
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  hidden={!open}
                >
                  {mod.lessons.map((lesson, lessonIndex) => (
                    <li key={lesson.id}>
                      <div className="syllabus__row">
                        <span className="syllabus__index">
                          {(lessonIndex + 1).toLocaleString("fa-IR")}
                        </span>
                        <div className="syllabus__main">
                          <div className="syllabus__heading">
                            <strong>{lesson.title}</strong>
                            {completedSet.has(lesson.id) ? (
                              <em className="syllabus__done">تکمیل</em>
                            ) : null}
                          </div>
                          <div className="syllabus__watch">
                            {lesson.durationMinutes != null ? (
                              <time>
                                {lesson.durationMinutes.toLocaleString("fa-IR")}{" "}
                                دقیقه
                              </time>
                            ) : null}
                            {(() => {
                              const hasPlayable =
                                lesson.hasSiteVideo ||
                                lesson.hasPreviewMedia ||
                                lesson.hasDxVodPlayback;
                              // Full lessons: enrolled only. Admin previews: authed is enough.
                              const canWatch =
                                hasPlayable &&
                                (enrolled ||
                                  (authed && lesson.isPreview === true));
                              if (canWatch) {
                                return (
                                  <AuthorizedLessonWatch
                                    courseSlug={courseSlug}
                                    lessonId={lesson.id}
                                    title={lesson.title}
                                    completed={completedSet.has(lesson.id)}
                                  />
                                );
                              }
                              if (isFree && !authed && loginHref) {
                                return (
                                  <Link
                                    className="syllabus__login"
                                    href={loginHref}
                                  >
                                    ورود برای مشاهده
                                  </Link>
                                );
                              }
                              if (isFree && authed && !enrolled) {
                                return (
                                  <a
                                    className="syllabus__login"
                                    href="#course-buy"
                                  >
                                    ثبت‌نام برای مشاهده
                                  </a>
                                );
                              }
                              if (spotPlayerProtected && !lesson.isPreview) {
                                return (
                                  <span className="syllabus__spot">
                                    اسپات‌پلیر
                                  </span>
                                );
                              }
                              return null;
                            })()}
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </li>
            );
          })}
        </ol>
      )}
    </DisinabPlate>
  );
}
