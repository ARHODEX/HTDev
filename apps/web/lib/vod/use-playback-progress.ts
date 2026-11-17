"use client";

import { useEffect, useRef, useState } from "react";
import {
  finalizeDepartingProgress,
  loadProgressWithRetries,
  persistWithConflictRetry,
  type ProgressLoadPhase,
} from "./progress-continuity";
import {
  fetchLessonProgress,
  PROGRESS_GET_TIMEOUT_MS,
  PROGRESS_MIN_DELTA_SECONDS,
  PROGRESS_SAVE_INTERVAL_MS,
  saveLessonProgress,
  type LessonProgress,
} from "./progress-client";
import {
  shouldApplyWriteOutcome,
  statusAfterLoadOutcome,
  statusAfterWriteOutcome,
  type ProgressPersistStatus,
} from "./progress-write-generation";
import {
  freezeProgressIdentityBinding,
  freezeProgressWriteBinding,
  isValidProgressIdentityBinding,
  isValidProgressWriteBinding,
  type ProgressIdentityBinding,
  type ProgressWriteBinding,
} from "./progress-write-binding";

export type { ProgressWriteBinding, ProgressIdentityBinding, ProgressPersistStatus };

export type PersistResult = {
  ok: boolean;
  revision?: number;
  pendingLoad?: boolean;
  unresolved?: string;
};

async function timedFetchLessonProgress(input: {
  courseId: string;
  lessonId: string;
  timeoutMs?: number;
}) {
  return fetchLessonProgress({
    courseId: input.courseId,
    lessonId: input.lessonId,
    timeoutMs: input.timeoutMs ?? PROGRESS_GET_TIMEOUT_MS,
  });
}

/**
 * Load + persist lesson progress for an authorized DX_VOD session.
 * Failures never block playback.
 *
 * M-85-R3: every write (including finalize) owns a progressGen token.
 * M-85-R4: GET uses finite timeout; timeout ≠ revision 0.
 * M-85-R5: persistStatus is honest and generation-gated.
 */
export function usePlaybackProgress(input: {
  courseId: string | null;
  lessonId: string | null;
  sessionId: string | null;
  enabled: boolean;
}) {
  const [progress, setProgress] = useState<LessonProgress | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [revisionKnown, setRevisionKnown] = useState(false);
  const [persistStatus, setPersistStatus] =
    useState<ProgressPersistStatus>("loading");

  const loadPhaseRef = useRef<ProgressLoadPhase>("pending");
  const revisionRef = useRef<number | null>(null);
  const capturedPosRef = useRef(0);
  const lastSavedPositionRef = useRef(0);
  const lastSaveAtRef = useRef(0);
  const savingRef = useRef(false);
  const generationRef = useRef(0);
  const progressGenRef = useRef(0);
  const sessionIdRef = useRef(input.sessionId);
  sessionIdRef.current = input.sessionId;

  useEffect(() => {
    if (!input.enabled || !input.courseId || !input.lessonId) {
      setProgress(null);
      setRevisionKnown(false);
      setPersistStatus("loading");
      setLoadError(null);
      loadPhaseRef.current = "pending";
      revisionRef.current = null;
      return;
    }
    const generation = ++generationRef.current;
    const courseId = input.courseId;
    const lessonId = input.lessonId;
    let cancelled = false;
    loadPhaseRef.current = "pending";
    revisionRef.current = null;
    setRevisionKnown(false);
    setLoadError(null);
    setPersistStatus("loading");
    // Preserve captured position across load retries for the same lesson visit;
    // reset only when the lesson identity changes (new effect generation).
    capturedPosRef.current = 0;

    void (async () => {
      const result = await loadProgressWithRetries({
        courseId,
        lessonId,
        fetchOnce: timedFetchLessonProgress,
        shouldAbort: () => cancelled || generation !== generationRef.current,
      });
      if (cancelled || generation !== generationRef.current) return;

      if (!result.ok) {
        loadPhaseRef.current = "unknown";
        revisionRef.current = null;
        setProgress(null);
        setRevisionKnown(false);
        setLoadError(
          result.reason === "timeout"
            ? "progress_timeout"
            : "progress_unavailable",
        );
        setPersistStatus(
          statusAfterLoadOutcome({ ok: false, reason: result.reason }),
        );
        return;
      }

      loadPhaseRef.current = "known";
      revisionRef.current = result.progress.revision;
      setLoadError(null);
      setProgress(result.progress);
      lastSavedPositionRef.current = result.progress.resumePositionSeconds;
      setRevisionKnown(true);
      setPersistStatus(statusAfterLoadOutcome({ ok: true }));

      const sid = sessionIdRef.current;
      const captured = capturedPosRef.current;
      if (
        sid &&
        captured > lastSavedPositionRef.current + PROGRESS_MIN_DELTA_SECONDS
      ) {
        void persistInternal(captured, {
          force: true,
          identity: {
            courseId,
            lessonId,
            sessionId: sid,
          },
        });
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input.enabled, input.courseId, input.lessonId]);

  function observePosition(positionSeconds: number) {
    if (Number.isFinite(positionSeconds) && positionSeconds >= 0) {
      capturedPosRef.current = positionSeconds;
    }
  }

  function snapshotBinding(): ProgressWriteBinding | null {
    if (!input.enabled || revisionRef.current == null) return null;
    return freezeProgressWriteBinding({
      courseId: input.courseId,
      lessonId: input.lessonId,
      sessionId: input.sessionId,
      revision: revisionRef.current,
      revisionKnown: loadPhaseRef.current === "known",
    });
  }

  function snapshotIdentity(): ProgressIdentityBinding | null {
    if (!input.enabled) return null;
    return freezeProgressIdentityBinding({
      courseId: input.courseId,
      lessonId: input.lessonId,
      sessionId: input.sessionId,
    });
  }

  function applyWriteLocalState(inputApply: {
    writeGen: number;
    bindingLessonId: string;
    bindingCourseId: string;
    result: {
      ok: boolean;
      progress?: LessonProgress;
      revision?: number;
      unresolved?: string;
    };
  }) {
    if (
      !shouldApplyWriteOutcome({
        writeGen: inputApply.writeGen,
        currentGen: progressGenRef.current,
      })
    ) {
      return { applied: false as const };
    }

    const sameLesson =
      inputApply.bindingLessonId === input.lessonId &&
      inputApply.bindingCourseId === input.courseId;

    // Cross-lesson responses must not mutate the live lesson's status/refs.
    if (!sameLesson) {
      return { applied: true as const, crossLesson: true as const };
    }

    if (inputApply.result.ok && inputApply.result.progress) {
      revisionRef.current = inputApply.result.progress.revision;
      lastSavedPositionRef.current = inputApply.result.progress.positionSeconds;
      lastSaveAtRef.current = Date.now();
      setProgress(inputApply.result.progress);
      loadPhaseRef.current = "known";
      setRevisionKnown(true);
      setLoadError(null);
      setPersistStatus(statusAfterWriteOutcome({ ok: true }));
      return { applied: true as const };
    }

    if (inputApply.result.progress) {
      // Adopt authoritative conflict revision; do not claim save success.
      revisionRef.current = inputApply.result.progress.revision;
      setProgress(inputApply.result.progress);
    }

    setPersistStatus(
      statusAfterWriteOutcome({
        ok: false,
        unresolved: inputApply.result.unresolved,
      }),
    );
    return { applied: true as const };
  }

  async function persistInternal(
    positionSeconds: number,
    opts?: {
      force?: boolean;
      keepalive?: boolean;
      binding?: ProgressWriteBinding;
      identity?: ProgressIdentityBinding;
      finalize?: boolean;
    },
  ): Promise<PersistResult> {
    observePosition(positionSeconds);

    if (opts?.finalize && opts.identity) {
      if (!isValidProgressIdentityBinding(opts.identity)) {
        return { ok: false, unresolved: "invalid_identity" };
      }
      const identity = opts.identity;
      const departPhase = loadPhaseRef.current;
      const departRevision = revisionRef.current;
      const writeGen = ++progressGenRef.current;
      savingRef.current = true;
      // Only surface "saving" when this identity is still the live lesson.
      if (
        identity.lessonId === input.lessonId &&
        identity.courseId === input.courseId
      ) {
        setPersistStatus("saving");
      }

      try {
        const result = await finalizeDepartingProgress({
          identity,
          positionSeconds: capturedPosRef.current,
          loadPhase: departPhase,
          knownRevision: departRevision,
          fetchOnce: timedFetchLessonProgress,
          save: saveLessonProgress,
        });

        const applied = applyWriteLocalState({
          writeGen,
          bindingLessonId: identity.lessonId,
          bindingCourseId: identity.courseId,
          result,
        });

        if (!applied.applied) {
          return { ok: false, unresolved: "stale_generation" };
        }

        if (result.ok && result.progress) {
          return { ok: true, revision: result.progress.revision };
        }
        if (result.unresolved === "load_failed") {
          return { ok: false, unresolved: "load_failed" };
        }
        return {
          ok: false,
          revision: result.revision,
          unresolved: result.unresolved ?? "error",
        };
      } finally {
        if (
          shouldApplyWriteOutcome({
            writeGen,
            currentGen: progressGenRef.current,
          })
        ) {
          savingRef.current = false;
        }
      }
    }

    let binding: ProgressWriteBinding | null = null;
    if (opts?.binding && isValidProgressWriteBinding(opts.binding)) {
      binding = opts.binding;
    } else if (
      opts?.identity &&
      isValidProgressIdentityBinding(opts.identity) &&
      loadPhaseRef.current === "known" &&
      revisionRef.current != null
    ) {
      binding = {
        ...opts.identity,
        revision: revisionRef.current,
      };
    } else {
      binding = snapshotBinding();
    }

    if (!binding) {
      return { ok: false, pendingLoad: true };
    }

    if (savingRef.current && !opts?.keepalive && !opts?.force) {
      return { ok: false };
    }

    const now = Date.now();
    const delta = Math.abs(positionSeconds - lastSavedPositionRef.current);
    if (!opts?.force) {
      if (now - lastSaveAtRef.current < PROGRESS_SAVE_INTERVAL_MS) {
        return { ok: false };
      }
      if (delta < PROGRESS_MIN_DELTA_SECONDS) return { ok: false };
    }

    const writeGen = ++progressGenRef.current;
    savingRef.current = true;
    setPersistStatus("saving");

    try {
      const result = await persistWithConflictRetry({
        binding: {
          ...binding,
          revision: binding.revision,
        },
        positionSeconds,
        keepalive: opts?.keepalive,
        save: saveLessonProgress,
        fetchOnce: timedFetchLessonProgress,
      });

      const applied = applyWriteLocalState({
        writeGen,
        bindingLessonId: binding.lessonId,
        bindingCourseId: binding.courseId,
        result,
      });

      if (!applied.applied) {
        return { ok: false, unresolved: "stale_generation" };
      }

      if (result.ok && result.progress) {
        return { ok: true, revision: result.progress.revision };
      }
      return {
        ok: false,
        revision: result.revision,
        unresolved: result.unresolved,
      };
    } finally {
      if (
        shouldApplyWriteOutcome({
          writeGen,
          currentGen: progressGenRef.current,
        })
      ) {
        savingRef.current = false;
      }
    }
  }

  async function persist(
    positionSeconds: number,
    opts?: {
      force?: boolean;
      keepalive?: boolean;
      binding?: ProgressWriteBinding;
      identity?: ProgressIdentityBinding;
      finalize?: boolean;
    },
  ): Promise<PersistResult> {
    return persistInternal(positionSeconds, opts);
  }

  return {
    progress,
    loadError,
    persistStatus,
    revisionKnown,
    /** @deprecated alias — means revisionKnown */
    progressReady: revisionKnown,
    observePosition,
    persist,
    snapshotBinding,
    snapshotIdentity,
  };
}
