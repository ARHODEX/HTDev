import { apiBaseUrl } from "../auth-constants";
import { randomUUID } from "node:crypto";
import { correlationHeaders } from "@zharfa/config/client-ip";
import { redactVodSecrets } from "./credential-crypto";

export type NestJson = Record<string, unknown>;

export type NestResult = {
  ok: boolean;
  status: number;
  body: NestJson;
};

/**
 * Forward only allowlisted VOD paths to Nest. Reject absolute/foreign URLs.
 * Never logs response bodies that may contain sessionToken.
 */
export async function nestVodFetch(
  appSessionToken: string,
  path: string,
  init?: {
    method?: "GET" | "POST" | "PUT";
    body?: unknown;
    userAgent?: string | null;
  },
): Promise<NestResult> {
  if (!path.startsWith("/vod/")) {
    throw new Error("VOD BFF: path not allowlisted");
  }
  if (path.includes("://") || path.includes("..")) {
    throw new Error("VOD BFF: rejected upstream URL");
  }

  const url = `${apiBaseUrl()}${path}`;
  const requestId = randomUUID();
  let res: Response;
  try {
    res = await fetch(url, {
      method: init?.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...correlationHeaders(requestId),
        Authorization: `Bearer ${appSessionToken}`,
        "x-session-token": appSessionToken,
        ...(init?.userAgent ? { "User-Agent": init.userAgent } : {}),
      },
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    console.error(JSON.stringify({ requestId, service: "web", operation: "vod.upstream", code: "VOD_UPSTREAM_UNAVAILABLE" }));
    return {
      ok: false,
      status: 503,
      body: { message: "nest_unavailable", code: "VOD_UPSTREAM_UNAVAILABLE", requestId },
    };
  }

  const body = (await res.json().catch(() => ({}))) as NestJson;
  return { ok: res.ok, status: res.status, body };
}

/** Safe log line — never includes tokens. */
export function safeNestStatusLog(path: string, status: number): string {
  return redactVodSecrets(`vod-bff nest ${path} → ${status}`);
}

export type NestCreateSessionResponse = {
  sessionId: string;
  sessionToken: string;
  expiresAt: string;
  courseId: string;
  lessonId: string;
  videoAssetId: string;
  accessMode: string;
  playable: boolean;
  encryption: string;
  concurrentSessionLimit?: number;
  revokedOldestSessions?: number;
  note?: string;
};

export type NestValidateResponse = {
  valid: boolean;
  sessionId: string;
  expiresAt: string;
  courseId: string;
  lessonId: string;
  videoAssetId: string;
  assetVersionId?: string | null;
  playable: boolean;
};

export type NestPlaybackContext = {
  courseId: string;
  lessonId: string;
  playbackProvider: string;
  videoAssetId: string | null;
  canCreateDxVodSession: boolean;
  accessChannelHint: string;
  note?: string;
};

/** Strip Nest create/renew payload to browser-safe fields. */
export function safeCreateResponse(
  raw: NestCreateSessionResponse & { renewed?: boolean },
) {
  const { sessionToken: _t, ...rest } = raw as NestCreateSessionResponse & {
    sessionToken?: string;
    renewed?: boolean;
  };
  void _t;
  return {
    sessionId: rest.sessionId,
    expiresAt: rest.expiresAt,
    courseId: rest.courseId,
    lessonId: rest.lessonId,
    videoAssetId: rest.videoAssetId,
    accessMode: rest.accessMode,
    playable: rest.playable,
    encryption: rest.encryption,
    concurrentSessionLimit: rest.concurrentSessionLimit,
    revokedOldestSessions: rest.revokedOldestSessions,
    note: rest.note,
    ...(rest.renewed ? { renewed: true as const } : {}),
  };
}

export function safeValidateResponse(raw: NestValidateResponse) {
  return {
    valid: raw.valid,
    sessionId: raw.sessionId,
    expiresAt: raw.expiresAt,
    courseId: raw.courseId,
    lessonId: raw.lessonId,
    videoAssetId: raw.videoAssetId,
    playable: raw.playable,
  };
}
