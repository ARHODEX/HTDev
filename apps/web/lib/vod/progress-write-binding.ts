/**
 * Frozen progress write binding for departing-lesson saves (M-83-3 / M-85-B).
 * Not an authorization token — Nest still validates session↔lesson↔user.
 */

export type ProgressWriteBinding = {
  courseId: string;
  lessonId: string;
  sessionId: string;
  revision: number;
};

/** Identity freeze without revision — revision resolved when known (M-85-B-R1). */
export type ProgressIdentityBinding = {
  courseId: string;
  lessonId: string;
  sessionId: string;
};

export function isValidProgressWriteBinding(
  value: unknown,
): value is ProgressWriteBinding {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.courseId === "string" &&
    v.courseId.length > 0 &&
    typeof v.lessonId === "string" &&
    v.lessonId.length > 0 &&
    typeof v.sessionId === "string" &&
    v.sessionId.length >= 8 &&
    typeof v.revision === "number" &&
    Number.isFinite(v.revision) &&
    v.revision >= 0
  );
}

export function isValidProgressIdentityBinding(
  value: unknown,
): value is ProgressIdentityBinding {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.courseId === "string" &&
    v.courseId.length > 0 &&
    typeof v.lessonId === "string" &&
    v.lessonId.length > 0 &&
    typeof v.sessionId === "string" &&
    v.sessionId.length >= 8
  );
}

/**
 * Freeze a write binding only when revision is authoritatively known
 * (successful GET empty/existing — never failed GET).
 */
export function freezeProgressWriteBinding(input: {
  courseId: string | null;
  lessonId: string | null;
  sessionId: string | null;
  revision: number;
  /** True only when loadPhase === 'known'. */
  revisionKnown: boolean;
}): ProgressWriteBinding | null {
  if (!input.revisionKnown) return null;
  if (!input.courseId || !input.lessonId || !input.sessionId) return null;
  const candidate = {
    courseId: input.courseId,
    lessonId: input.lessonId,
    sessionId: input.sessionId,
    revision: input.revision,
  };
  return isValidProgressWriteBinding(candidate) ? candidate : null;
}

export function freezeProgressIdentityBinding(input: {
  courseId: string | null;
  lessonId: string | null;
  sessionId: string | null;
}): ProgressIdentityBinding | null {
  if (!input.courseId || !input.lessonId || !input.sessionId) return null;
  const candidate = {
    courseId: input.courseId,
    lessonId: input.lessonId,
    sessionId: input.sessionId,
  };
  return isValidProgressIdentityBinding(candidate) ? candidate : null;
}
