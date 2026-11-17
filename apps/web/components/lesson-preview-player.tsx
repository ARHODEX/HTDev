"use client";

/**
 * Legacy plain-HTML lesson watch — superseded by AuthorizedLessonWatch + DxVodPlayer.
 * Kept as a named export for import compatibility; do not use for course playback.
 * @deprecated Use AuthorizedLessonWatch (backend-authorized) instead.
 */
export function LessonWatch(_props: {
  src: string;
  title: string;
}): null {
  if (process.env.NODE_ENV !== "production") {
    // eslint-disable-next-line no-console
    console.warn(
      "[LessonWatch] Deprecated — use AuthorizedLessonWatch / DxVodPlayer.",
    );
  }
  return null;
}
