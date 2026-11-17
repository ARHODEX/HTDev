/**
 * Allowlisted relative HLS / key identifiers for same-origin BFF media proxy.
 * Mirrors Nest `assertSafeHlsRelativePath` + keyId hex shape — fail closed.
 */

const SESSION_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const KEY_ID_RE = /^[a-f0-9]{32}$/i;
const VARIANT_RE = /^stream_\d+$/;
const SEGMENT_RE = /^seg_\d+\.ts$/;

export function assertSafeSessionId(raw: string): string {
  const id = raw.trim();
  if (!SESSION_ID_RE.test(id) || id.includes("..")) {
    throw new MediaPathError("invalid_session");
  }
  return id;
}

export function assertSafeKeyId(raw: string): string {
  const id = raw.trim().toLowerCase();
  if (!KEY_ID_RE.test(id)) {
    throw new MediaPathError("invalid_key");
  }
  return id;
}

export function assertSafeMediaRelativePath(raw: string): string {
  const rel = raw.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!rel || rel.includes("..") || rel.includes("\0") || rel.includes("://")) {
    throw new MediaPathError("invalid_path");
  }
  if (
    rel !== "master.m3u8" &&
    !/^stream_\d+\/index\.m3u8$/.test(rel) &&
    !/^stream_\d+\/seg_\d+\.ts$/.test(rel)
  ) {
    throw new MediaPathError("invalid_path");
  }
  return rel;
}

export function assertSafeVariant(raw: string): string {
  const v = raw.trim();
  if (!VARIANT_RE.test(v)) throw new MediaPathError("invalid_path");
  return v;
}

export function assertSafeSegment(raw: string): string {
  const s = raw.trim();
  if (!SEGMENT_RE.test(s)) throw new MediaPathError("invalid_path");
  return s;
}

export class MediaPathError extends Error {
  constructor(readonly code: "invalid_session" | "invalid_key" | "invalid_path") {
    super(code);
    this.name = "MediaPathError";
  }
}

/** Map Nest accessMode → delivery channel path segment. */
export function deliveryChannelFromAccessMode(
  accessMode: string,
): "student" | "review" {
  if (accessMode === "owner_review" || accessMode === "instructor_review") {
    return "review";
  }
  return "student";
}

/**
 * Nest absolute delivery prefix for a session (no trailing slash).
 * Used when validating URI rewrite targets.
 */
export function nestDeliveryMediaPrefix(
  sessionId: string,
  channel: "student" | "review",
): string {
  return channel === "review"
    ? `/vod/delivery/review/sessions/${sessionId}/media`
    : `/vod/delivery/sessions/${sessionId}/media`;
}

export function nestDeliveryKeyPrefix(
  sessionId: string,
  channel: "student" | "review",
): string {
  return channel === "review"
    ? `/vod/delivery/review/sessions/${sessionId}/keys`
    : `/vod/delivery/sessions/${sessionId}/keys`;
}

/** Same-origin BFF prefixes the browser must use. */
export function bffDeliveryMediaPrefix(
  sessionId: string,
  channel: "student" | "review",
): string {
  return channel === "review"
    ? `/api/vod/delivery/review/sessions/${sessionId}/media`
    : `/api/vod/delivery/sessions/${sessionId}/media`;
}

export function bffDeliveryKeyPrefix(
  sessionId: string,
  channel: "student" | "review",
): string {
  return channel === "review"
    ? `/api/vod/delivery/review/sessions/${sessionId}/keys`
    : `/api/vod/delivery/sessions/${sessionId}/keys`;
}

/**
 * Build Nest upstream path for a media/key request (allowlisted only).
 */
export function nestUpstreamPath(input: {
  sessionId: string;
  channel: "student" | "review";
  kind: "media" | "key";
  relativePath?: string;
  keyId?: string;
}): string {
  const sid = assertSafeSessionId(input.sessionId);
  if (input.kind === "key") {
    const keyId = assertSafeKeyId(input.keyId ?? "");
    return `${nestDeliveryKeyPrefix(sid, input.channel)}/${keyId}`;
  }
  const rel = assertSafeMediaRelativePath(input.relativePath ?? "");
  return `${nestDeliveryMediaPrefix(sid, input.channel)}/${rel}`;
}
