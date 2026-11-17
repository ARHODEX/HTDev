/**
 * Phase 8.5 — create-response adoption / targeted revoke (M-83-4).
 * Pure helper so cancel-vs-parse ordering can be unit-tested without React.
 */

export type PlaybackSessionCreateMeta = {
  sessionId: string;
  expiresAt: string;
  courseId: string;
  lessonId: string;
  videoAssetId: string;
  accessMode: string;
  playable: boolean;
  encryption: string;
};

export type ProcessCreateResult =
  | { kind: "ready"; session: PlaybackSessionCreateMeta }
  | { kind: "unplayable"; reason: string; sessionId: string }
  | { kind: "error"; message: string }
  | { kind: "stale" };

const MIN_SESSION_ID_LEN = 8;

export function parseSessionId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const sid = raw.trim();
  return sid.length >= MIN_SESSION_ID_LEN ? sid : null;
}

export function mapCreateBodyToSession(
  data: Record<string, unknown>,
): PlaybackSessionCreateMeta | null {
  const sessionId = parseSessionId(data.sessionId);
  if (!sessionId) return null;
  if (typeof data.expiresAt !== "string" || !data.expiresAt) return null;
  if (typeof data.courseId !== "string" || !data.courseId) return null;
  if (typeof data.lessonId !== "string" || !data.lessonId) return null;
  if (typeof data.videoAssetId !== "string" || !data.videoAssetId) return null;
  if (typeof data.accessMode !== "string" || !data.accessMode) return null;
  if (typeof data.encryption !== "string") return null;
  return {
    sessionId,
    expiresAt: data.expiresAt,
    courseId: data.courseId,
    lessonId: data.lessonId,
    videoAssetId: data.videoAssetId,
    accessMode: data.accessMode,
    playable: data.playable !== false,
    encryption: data.encryption,
  };
}

/**
 * After a successful HTTP create (res.ok), always parse the body before
 * honouring cancel/stale. Revoke the exact sessionId when stale — never invent ids.
 */
export async function processPlaybackSessionCreateResponse(input: {
  res: { ok: boolean; json: () => Promise<unknown> };
  isStale: () => boolean;
  /** Best-effort targeted revoke; must not throw to caller. */
  revokeSession: (sessionId: string) => void;
  errorMessage?: string;
  unplayableReason?: string;
}): Promise<ProcessCreateResult> {
  const errorMessage = input.errorMessage ?? "ایجاد نشست پخش ناموفق بود.";
  const unplayableReason =
    input.unplayableReason ?? "پخش برای این جلسه هنوز فعال نیست.";

  if (!input.res.ok) {
    if (input.isStale()) return { kind: "stale" };
    return { kind: "error", message: errorMessage };
  }

  // M-83-4: parse before cancel decision so we can revoke ACTIVE sessions.
  let raw: unknown;
  try {
    raw = await input.res.json();
  } catch {
    if (input.isStale()) return { kind: "stale" };
    return { kind: "error", message: errorMessage };
  }

  if (!raw || typeof raw !== "object") {
    if (input.isStale()) return { kind: "stale" };
    return { kind: "error", message: errorMessage };
  }

  const data = raw as Record<string, unknown>;
  const sessionId = parseSessionId(data.sessionId);

  function safeRevoke(id: string) {
    try {
      input.revokeSession(id);
    } catch {
      /* best-effort — never reject create processing */
    }
  }

  if (input.isStale()) {
    if (sessionId) safeRevoke(sessionId);
    return { kind: "stale" };
  }

  const session = mapCreateBodyToSession(data);
  if (!session) {
    // Malformed body — only revoke if we have a plausible id.
    if (sessionId) safeRevoke(sessionId);
    return { kind: "error", message: errorMessage };
  }

  if (session.playable === false) {
    safeRevoke(session.sessionId);
    return {
      kind: "unplayable",
      reason: unplayableReason,
      sessionId: session.sessionId,
    };
  }

  // Re-check stale after sync work (generation may have flipped).
  if (input.isStale()) {
    safeRevoke(session.sessionId);
    return { kind: "stale" };
  }

  return { kind: "ready", session };
}

/** Fire-and-forget same-origin revoke used by the session hook. */
export function fireRevokePlaybackSession(sessionId: string): void {
  void fetch(
    `/api/vod/playback-sessions/${encodeURIComponent(sessionId)}/revoke`,
    {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
      cache: "no-store",
      keepalive: true,
    },
  ).catch(() => undefined);
}

export type CreateAdoptionDecision =
  | { action: "adopt"; session: PlaybackSessionCreateMeta }
  | { action: "surface-error"; message: string }
  | { action: "surface-unplayable"; reason: string }
  | { action: "ignore" };

/**
 * M-85-A: final fence after processPlaybackSessionCreateResponse returns.
 * Stale ready outcomes are revoked and never adopted into React state.
 */
export function decideCreateOutcomeAdoption(input: {
  outcome: ProcessCreateResult;
  isStale: () => boolean;
  revokeSession: (sessionId: string) => void;
}): CreateAdoptionDecision {
  function safeRevoke(id: string) {
    try {
      input.revokeSession(id);
    } catch {
      /* best-effort */
    }
  }

  const { outcome } = input;
  if (outcome.kind === "stale") return { action: "ignore" };

  if (input.isStale()) {
    if (outcome.kind === "ready") {
      safeRevoke(outcome.session.sessionId);
    }
    // unplayable was already revoked inside processPlaybackSessionCreateResponse.
    return { action: "ignore" };
  }

  if (outcome.kind === "ready") {
    return { action: "adopt", session: outcome.session };
  }
  if (outcome.kind === "error") {
    return { action: "surface-error", message: outcome.message };
  }
  return { action: "surface-unplayable", reason: outcome.reason };
}
