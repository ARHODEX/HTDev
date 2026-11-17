import { NextResponse } from "next/server";
import { requireAppSession, requireSameOrigin } from "../../../../lib/vod/bff-auth";
import { mapNestError, vodError } from "../../../../lib/vod/bff-errors";
import {
  clearLegacyVodCredentialCookie,
  putCredential,
} from "../../../../lib/vod/credential-store";
import {
  nestVodFetch,
  type NestCreateSessionResponse,
  type NestPlaybackContext,
} from "../../../../lib/vod/nest-client";
import {
  applyCreateSuccess,
  looksLikeOpaqueId,
} from "../../../../lib/vod/session-ops";

/**
 * POST /api/vod/playback-sessions
 * Creates Nest session, persists token in Redis (server-side), returns safe metadata.
 */
export async function POST(request: Request) {
  const blocked = await requireSameOrigin(request);
  if (blocked) return blocked;

  const auth = await requireAppSession();
  if (!auth.ok) return auth.response;

  let body: {
    courseId?: unknown;
    lessonId?: unknown;
    videoAssetId?: unknown;
    deviceLabel?: unknown;
    accessMode?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return vodError(400, "invalid_request");
  }

  if (body.accessMode !== undefined) {
    return vodError(
      400,
      "invalid_request",
      "accessMode is not client-selectable.",
    );
  }

  if (
    !looksLikeOpaqueId(body.courseId) ||
    !looksLikeOpaqueId(body.lessonId) ||
    !looksLikeOpaqueId(body.videoAssetId)
  ) {
    return vodError(400, "invalid_request");
  }

  const courseId = body.courseId;
  const lessonId = body.lessonId;
  const videoAssetId = body.videoAssetId;
  const deviceLabel =
    typeof body.deviceLabel === "string"
      ? body.deviceLabel.trim().slice(0, 80)
      : undefined;

  const ctxRes = await nestVodFetch(
    auth.token,
    `/vod/playback-context?courseId=${encodeURIComponent(courseId)}&lessonId=${encodeURIComponent(lessonId)}`,
    { method: "GET" },
  );
  if (!ctxRes.ok) {
    return mapNestError(ctxRes.status, ctxRes.body as { message?: string });
  }
  const ctx = ctxRes.body as unknown as NestPlaybackContext;
  if (!ctx.canCreateDxVodSession || ctx.videoAssetId !== videoAssetId) {
    return vodError(403, "forbidden", "رسانه برای این جلسه مجاز نیست.");
  }

  const createRes = await nestVodFetch(auth.token, "/vod/playback-sessions", {
    method: "POST",
    body: {
      courseId,
      lessonId,
      videoAssetId,
      ...(deviceLabel ? { deviceLabel } : {}),
    },
    userAgent: request.headers.get("user-agent"),
  });

  if (!createRes.ok) {
    return mapNestError(createRes.status, createRes.body as { message?: string });
  }

  const created = createRes.body as unknown as NestCreateSessionResponse;
  if (
    typeof created.sessionToken !== "string" ||
    typeof created.sessionId !== "string"
  ) {
    return vodError(503, "nest_unavailable");
  }

  const { entry, response } = applyCreateSuccess(auth.user.id, created);

  try {
    await putCredential(entry);
  } catch {
    // Persistence failed — revoke Nest session; do not leave orphan active slot.
    await nestVodFetch(
      auth.token,
      `/vod/playback-sessions/${encodeURIComponent(created.sessionId)}/revoke`,
      {
        method: "POST",
        body: { sessionToken: created.sessionToken },
      },
    ).catch(() => undefined);
    return vodError(503, "storage_unavailable");
  }

  const out = NextResponse.json(response, {
    status: 201,
    headers: { "Cache-Control": "private, no-store" },
  });
  // Clear any legacy multi-entry cookie vault (H2).
  clearLegacyVodCredentialCookie(out.cookies);
  return out;
}
