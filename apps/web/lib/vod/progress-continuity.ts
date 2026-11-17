/**
 * Phase 8.5 progress continuity helpers.
 * Arm observation early; write only with known revision; bounded 409 recovery;
 * M-85-R4 bounded GET; M-85-R6 bounded PUT + finalize deadline.
 */

import {
  PROGRESS_FINALIZE_TOTAL_DEADLINE_MS,
  PROGRESS_GET_TIMEOUT_MS,
  PROGRESS_PUT_TIMEOUT_MS,
  PROGRESS_SAVE_TOTAL_DEADLINE_MS,
  type LessonProgress,
} from "./progress-client";
import type { ProgressWriteBinding } from "./progress-write-binding";

/** Successful empty GET uses revision 0; failed GET must stay unknown. */
export type ProgressLoadPhase = "pending" | "known" | "unknown";

export const PROGRESS_DEPART_LOAD_WAIT_MS = 2_000;
export const PROGRESS_CONFLICT_MAX_RETRIES = 2;
export const PROGRESS_LOAD_MAX_RETRIES = 2;
export const PROGRESS_POSITION_EPS = 0.5;

export type SaveFn = (input: {
  courseId: string;
  lessonId: string;
  positionSeconds: number;
  revision: number;
  sessionId?: string;
  keepalive?: boolean;
  timeoutMs?: number;
}) => Promise<
  | { ok: true; progress: LessonProgress }
  | {
      ok: false;
      status: number;
      conflict?: LessonProgress;
      reason?: "timeout" | "aborted" | "network";
    }
>;

export type FetchFn = (input: {
  courseId: string;
  lessonId: string;
  timeoutMs?: number;
}) => Promise<
  | { ok: true; progress: LessonProgress }
  | {
      ok: false;
      reason: "http" | "network" | "timeout" | "aborted";
      status?: number;
    }
>;

export type PersistUnresolved =
  | "conflict_preserved"
  | "conflict_exhausted"
  | "error"
  | "identity"
  | "timeout"
  | "deadline";

export function shouldOverwriteServerPosition(
  localPosition: number,
  serverPosition: number,
): boolean {
  return localPosition > serverPosition + PROGRESS_POSITION_EPS;
}

export function conflictMatchesBinding(
  conflict: LessonProgress,
  binding: Pick<ProgressWriteBinding, "courseId" | "lessonId">,
): boolean {
  return (
    conflict.courseId === binding.courseId &&
    conflict.lessonId === binding.lessonId
  );
}

export function remainingMs(
  deadlineAt: number,
  nowMs: number = Date.now(),
): number {
  return Math.max(0, deadlineAt - nowMs);
}

/**
 * After an ambiguous PUT timeout: optional authoritative GET for the frozen
 * identity. Never claims save success. Never fabricates revision 0 on GET fail.
 * Never blind-replays the PUT.
 */
export async function reconcileAfterAmbiguousTimeout(input: {
  binding: Pick<ProgressWriteBinding, "courseId" | "lessonId">;
  fetchOnce: FetchFn;
  timeoutMs: number;
}): Promise<{
  ok: false;
  progress?: LessonProgress;
  revision?: number;
  unresolved: "timeout" | "identity";
}> {
  if (input.timeoutMs <= 0) {
    return { ok: false, unresolved: "timeout" };
  }
  const fetched = await input.fetchOnce({
    courseId: input.binding.courseId,
    lessonId: input.binding.lessonId,
    timeoutMs: input.timeoutMs,
  });
  if (!fetched.ok) {
    return { ok: false, unresolved: "timeout" };
  }
  if (!conflictMatchesBinding(fetched.progress, input.binding)) {
    return { ok: false, unresolved: "identity" };
  }
  // Adopt server view for revision sync; client write not proven.
  return {
    ok: false,
    progress: fetched.progress,
    revision: fetched.progress.revision,
    unresolved: "timeout",
  };
}

/**
 * PUT with bounded 409 recovery and a shared wall-clock deadline (M-85-R6).
 * Timeout ⇒ no blind retry; optional reconcile via fetchOnce when provided.
 */
export async function persistWithConflictRetry(input: {
  binding: ProgressWriteBinding;
  positionSeconds: number;
  keepalive?: boolean;
  save: SaveFn;
  maxRetries?: number;
  /** Absolute deadline (ms since epoch). Default: now + SAVE_TOTAL. */
  deadlineAt?: number;
  now?: () => number;
  /** Optional GET for ambiguous timeout reconciliation. */
  fetchOnce?: FetchFn;
  putTimeoutMs?: number;
}): Promise<{
  ok: boolean;
  progress?: LessonProgress;
  revision?: number;
  unresolved?: PersistUnresolved;
}> {
  const maxRetries = input.maxRetries ?? PROGRESS_CONFLICT_MAX_RETRIES;
  const now = input.now ?? Date.now;
  const putCap = input.putTimeoutMs ?? PROGRESS_PUT_TIMEOUT_MS;
  const deadlineAt =
    input.deadlineAt ?? now() + PROGRESS_SAVE_TOTAL_DEADLINE_MS;
  let revision = input.binding.revision;
  let attempts = 0;

  while (attempts <= maxRetries) {
    const remaining = remainingMs(deadlineAt, now());
    if (remaining <= 0) {
      return { ok: false, unresolved: "deadline" };
    }

    const result = await input.save({
      courseId: input.binding.courseId,
      lessonId: input.binding.lessonId,
      sessionId: input.binding.sessionId,
      positionSeconds: input.positionSeconds,
      revision,
      keepalive: input.keepalive,
      timeoutMs: Math.min(putCap, remaining),
    });

    if (result.ok) {
      return {
        ok: true,
        progress: result.progress,
        revision: result.progress.revision,
      };
    }

    if (result.reason === "timeout") {
      // Ambiguous commit — do not blind-replay. Optional reconcile only.
      if (input.fetchOnce) {
        const left = remainingMs(deadlineAt, now());
        return reconcileAfterAmbiguousTimeout({
          binding: input.binding,
          fetchOnce: input.fetchOnce,
          timeoutMs: Math.min(PROGRESS_GET_TIMEOUT_MS, left),
        });
      }
      return { ok: false, unresolved: "timeout" };
    }

    if (result.status === 409 && result.conflict) {
      if (!conflictMatchesBinding(result.conflict, input.binding)) {
        return { ok: false, unresolved: "identity" };
      }
      if (
        !shouldOverwriteServerPosition(
          input.positionSeconds,
          result.conflict.positionSeconds,
        )
      ) {
        return {
          ok: false,
          progress: result.conflict,
          revision: result.conflict.revision,
          unresolved: "conflict_preserved",
        };
      }
      if (remainingMs(deadlineAt, now()) <= 0) {
        return {
          ok: false,
          progress: result.conflict,
          revision: result.conflict.revision,
          unresolved: "deadline",
        };
      }
      revision = result.conflict.revision;
      attempts += 1;
      continue;
    }

    return { ok: false, unresolved: "error" };
  }

  return { ok: false, unresolved: "conflict_exhausted" };
}

/**
 * Resolve authoritative revision for a departing save.
 * Uses known revision only when load already succeeded for this lesson.
 * Otherwise performs a lesson-scoped refetch — never fabricates revision 0.
 */
export async function resolveRevisionForDepart(input: {
  loadPhase: ProgressLoadPhase;
  knownRevision: number | null;
  fetchOnce: FetchFn;
  courseId: string;
  lessonId: string;
  timeoutMs?: number;
}): Promise<
  | { ok: true; revision: number; source: "known" | "refetch" }
  | { ok: false; reason: "unknown" }
> {
  if (input.loadPhase === "known" && input.knownRevision != null) {
    return { ok: true, revision: input.knownRevision, source: "known" };
  }

  const fetched = await input.fetchOnce({
    courseId: input.courseId,
    lessonId: input.lessonId,
    timeoutMs: input.timeoutMs,
  });
  if (fetched.ok) {
    return {
      ok: true,
      revision: fetched.progress.revision,
      source: "refetch",
    };
  }
  return { ok: false, reason: "unknown" };
}

export async function finalizeDepartingProgress(input: {
  identity: { courseId: string; lessonId: string; sessionId: string };
  positionSeconds: number;
  loadPhase: ProgressLoadPhase;
  knownRevision: number | null;
  fetchOnce: FetchFn;
  save: SaveFn;
  /** Total wall budget for refetch + save/conflict. */
  deadlineMs?: number;
  now?: () => number;
}): Promise<{
  ok: boolean;
  progress?: LessonProgress;
  revision?: number;
  unresolved?: string;
}> {
  const now = input.now ?? Date.now;
  const deadlineAt =
    now() + (input.deadlineMs ?? PROGRESS_FINALIZE_TOTAL_DEADLINE_MS);

  const needsRefetch = !(
    input.loadPhase === "known" && input.knownRevision != null
  );
  if (needsRefetch && remainingMs(deadlineAt, now()) <= 0) {
    return { ok: false, unresolved: "deadline" };
  }

  const resolved = await resolveRevisionForDepart({
    loadPhase: input.loadPhase,
    knownRevision: input.knownRevision,
    fetchOnce: input.fetchOnce,
    courseId: input.identity.courseId,
    lessonId: input.identity.lessonId,
    timeoutMs: needsRefetch
      ? Math.min(PROGRESS_GET_TIMEOUT_MS, remainingMs(deadlineAt, now()))
      : undefined,
  });

  if (!resolved.ok) {
    return { ok: false, unresolved: "load_failed" };
  }

  if (remainingMs(deadlineAt, now()) <= 0) {
    return { ok: false, unresolved: "deadline" };
  }

  return persistWithConflictRetry({
    binding: {
      courseId: input.identity.courseId,
      lessonId: input.identity.lessonId,
      sessionId: input.identity.sessionId,
      revision: resolved.revision,
    },
    positionSeconds: input.positionSeconds,
    keepalive: true,
    save: input.save,
    deadlineAt,
    now,
    fetchOnce: input.fetchOnce,
  });
}

/** Bounded GET retries for mid-session recovery (lesson-scoped). */
export async function loadProgressWithRetries(input: {
  courseId: string;
  lessonId: string;
  fetchOnce: FetchFn;
  maxRetries?: number;
  delayMs?: number;
  shouldAbort?: () => boolean;
  sleep?: (ms: number) => Promise<void>;
}): Promise<
  | { ok: true; progress: LessonProgress }
  | {
      ok: false;
      reason: "http" | "network" | "timeout" | "aborted";
      status?: number;
    }
> {
  const maxRetries = input.maxRetries ?? PROGRESS_LOAD_MAX_RETRIES;
  const delayMs = input.delayMs ?? 250;
  const sleep =
    input.sleep ??
    ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  let lastFail: {
    reason: "http" | "network" | "timeout" | "aborted";
    status?: number;
  } = {
    reason: "network",
  };

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (input.shouldAbort?.()) {
      return { ok: false, reason: "aborted" };
    }
    const result = await input.fetchOnce({
      courseId: input.courseId,
      lessonId: input.lessonId,
    });
    if (input.shouldAbort?.()) {
      return { ok: false, reason: "aborted" };
    }
    if (result.ok) {
      return result;
    }
    lastFail = { reason: result.reason, status: result.status };
    if (attempt < maxRetries) {
      await sleep(delayMs);
    }
  }
  return { ok: false, ...lastFail };
}
