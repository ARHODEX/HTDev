export type LessonProgress = {
  courseId: string;
  lessonId: string;
  positionSeconds: number;
  durationSeconds: number | null;
  completed: boolean;
  completedAt: string | null;
  revision: number;
  updatedAt: string;
  resumeFromStart: boolean;
  resumePositionSeconds: number;
};

export type CourseProgressSummary = {
  courseId: string;
  totalLessons: number;
  completedLessons: number;
  percentComplete: number;
  lessons: Array<{
    lessonId: string;
    completed: boolean;
    positionSeconds: number;
    durationSeconds: number | null;
    revision: number;
  }>;
};

/** Default bound for progress GET (initial load + depart refetch). M-85-R4 */
export const PROGRESS_GET_TIMEOUT_MS = 8_000;

/**
 * Per-attempt progress PUT timeout (M-85-R6).
 * Matches GET bound; aborting the client does not guarantee Nest cancelled the write.
 */
export const PROGRESS_PUT_TIMEOUT_MS = 8_000;

/**
 * Shared wall-clock budget for a conflict-retry PUT sequence (M-85-R6).
 * Each attempt uses remaining time capped by PROGRESS_PUT_TIMEOUT_MS.
 */
export const PROGRESS_SAVE_TOTAL_DEADLINE_MS = 10_000;

/**
 * Total finalize budget: one timed GET refetch + save/conflict sequence (M-85-R6).
 * = GET timeout + save total deadline.
 */
export const PROGRESS_FINALIZE_TOTAL_DEADLINE_MS =
  PROGRESS_GET_TIMEOUT_MS + PROGRESS_SAVE_TOTAL_DEADLINE_MS;

export type FetchLessonProgressResult =
  | { ok: true; progress: LessonProgress }
  | {
      ok: false;
      reason: "http" | "network" | "timeout" | "aborted";
      status?: number;
    };

export type SaveLessonProgressResult =
  | { ok: true; progress: LessonProgress }
  | {
      ok: false;
      status: number;
      conflict?: LessonProgress;
      /** Present for client-side settle failures; timeout is ambiguous commit. */
      reason?: "timeout" | "aborted" | "network";
    };

/**
 * Successful Nest GET always returns a DTO (empty row ⇒ revision 0).
 * HTTP/network/timeout ⇒ ok:false — must NOT be treated as empty/revision 0.
 *
 * M-85-R4: timeout always settles the returned promise even if fetch ignores abort.
 */
export async function fetchLessonProgress(input: {
  courseId: string;
  lessonId: string;
  signal?: AbortSignal;
  /** Finite timeout; 0 disables. Default PROGRESS_GET_TIMEOUT_MS. */
  timeoutMs?: number;
}): Promise<FetchLessonProgressResult> {
  const timeoutMs =
    input.timeoutMs === undefined ? PROGRESS_GET_TIMEOUT_MS : input.timeoutMs;

  if (input.signal?.aborted) {
    return { ok: false, reason: "aborted" };
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort();
  };
  if (input.signal) {
    input.signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  return await new Promise<FetchLessonProgressResult>((resolve) => {
    let settled = false;

    const finish = (result: FetchLessonProgressResult) => {
      if (settled) return;
      settled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (input.signal) {
        input.signal.removeEventListener("abort", onExternalAbort);
      }
      resolve(result);
    };

    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
        finish({ ok: false, reason: "timeout" });
      }, timeoutMs);
    }

    void (async () => {
      try {
        const res = await fetch(
          `/api/vod/progress/lessons/${encodeURIComponent(input.lessonId)}?courseId=${encodeURIComponent(input.courseId)}`,
          {
            credentials: "same-origin",
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (!res.ok) {
          finish({ ok: false, reason: "http", status: res.status });
          return;
        }
        const progress = (await res.json()) as LessonProgress;
        finish({ ok: true, progress });
      } catch {
        if (timedOut) {
          finish({ ok: false, reason: "timeout" });
          return;
        }
        if (input.signal?.aborted) {
          finish({ ok: false, reason: "aborted" });
          return;
        }
        if (controller.signal.aborted) {
          finish({ ok: false, reason: "aborted" });
          return;
        }
        finish({ ok: false, reason: "network" });
      }
    })();
  });
}

/**
 * PUT lesson progress with finite settle (M-85-R6).
 *
 * Keepalive departing writes: AbortSignal is NOT attached when `keepalive: true`
 * (browser compatibility). The public promise still settles via `finish()` timeout;
 * abort does not guarantee the server discarded the write.
 */
export async function saveLessonProgress(input: {
  courseId: string;
  lessonId: string;
  positionSeconds: number;
  revision: number;
  sessionId?: string;
  keepalive?: boolean;
  signal?: AbortSignal;
  /** Finite timeout; 0 disables. Default PROGRESS_PUT_TIMEOUT_MS. */
  timeoutMs?: number;
}): Promise<SaveLessonProgressResult> {
  const timeoutMs =
    input.timeoutMs === undefined ? PROGRESS_PUT_TIMEOUT_MS : input.timeoutMs;
  const useKeepalive = input.keepalive === true;

  if (input.signal?.aborted) {
    return { ok: false, status: 0, reason: "aborted" };
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let timedOut = false;

  const onExternalAbort = () => {
    if (!useKeepalive) controller.abort();
  };
  if (input.signal) {
    input.signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  return await new Promise<SaveLessonProgressResult>((resolve) => {
    let settled = false;

    const finish = (result: SaveLessonProgressResult) => {
      if (settled) return;
      settled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (input.signal) {
        input.signal.removeEventListener("abort", onExternalAbort);
      }
      resolve(result);
    };

    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        timedOut = true;
        if (!useKeepalive) controller.abort();
        // Ambiguous: Nest may have committed. Never success.
        finish({ ok: false, status: 0, reason: "timeout" });
      }, timeoutMs);
    }

    void (async () => {
      try {
        const init: RequestInit = {
          method: "PUT",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            courseId: input.courseId,
            positionSeconds: input.positionSeconds,
            revision: input.revision,
            ...(input.sessionId ? { sessionId: input.sessionId } : {}),
          }),
          cache: "no-store",
          keepalive: useKeepalive,
        };
        // Keepalive + AbortSignal is unreliable across browsers; settle via finish().
        if (!useKeepalive) {
          init.signal = controller.signal;
        }

        const res = await fetch(
          `/api/vod/progress/lessons/${encodeURIComponent(input.lessonId)}`,
          init,
        );
        if (res.status === 409) {
          const body = (await res.json().catch(() => ({}))) as {
            current?: LessonProgress;
            message?: { current?: LessonProgress } | string;
          };
          const conflict =
            body.current ??
            (typeof body.message === "object" && body.message
              ? body.message.current
              : undefined);
          finish({ ok: false, status: 409, conflict });
          return;
        }
        if (!res.ok) {
          finish({ ok: false, status: res.status });
          return;
        }
        finish({
          ok: true,
          progress: (await res.json()) as LessonProgress,
        });
      } catch {
        if (timedOut) {
          finish({ ok: false, status: 0, reason: "timeout" });
          return;
        }
        if (input.signal?.aborted) {
          finish({ ok: false, status: 0, reason: "aborted" });
          return;
        }
        if (!useKeepalive && controller.signal.aborted) {
          finish({ ok: false, status: 0, reason: "aborted" });
          return;
        }
        finish({ ok: false, status: 0, reason: "network" });
      }
    })();
  });
}

export async function fetchCourseProgressSummary(
  courseId: string,
): Promise<CourseProgressSummary | null> {
  const res = await fetch(
    `/api/vod/progress/courses/${encodeURIComponent(courseId)}/summary`,
    { credentials: "same-origin", cache: "no-store" },
  );
  if (!res.ok) return null;
  return (await res.json()) as CourseProgressSummary;
}

/** Throttle helper — min interval between periodic saves. */
export const PROGRESS_SAVE_INTERVAL_MS = 15_000;
export const PROGRESS_MIN_DELTA_SECONDS = 2;
