import { NextResponse } from "next/server";
import { requireAppSession } from "../../../../lib/vod/bff-auth";
import { mapNestError, vodError } from "../../../../lib/vod/bff-errors";
import {
  nestVodFetch,
  type NestPlaybackContext,
} from "../../../../lib/vod/nest-client";
import { looksLikeOpaqueId } from "../../../../lib/vod/session-ops";

/**
 * GET /api/vod/playback-context?courseId=&lessonId=
 * Authorized DX_VOD bootstrap metadata — no sessionToken, no storage paths.
 */
export async function GET(request: Request) {
  const auth = await requireAppSession();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const courseId = url.searchParams.get("courseId");
  const lessonId = url.searchParams.get("lessonId");
  if (!looksLikeOpaqueId(courseId) || !looksLikeOpaqueId(lessonId)) {
    return vodError(400, "invalid_request");
  }

  const nest = await nestVodFetch(
    auth.token,
    `/vod/playback-context?courseId=${encodeURIComponent(courseId)}&lessonId=${encodeURIComponent(lessonId)}`,
    { method: "GET" },
  );
  if (!nest.ok) {
    return mapNestError(nest.status, nest.body as { message?: string });
  }

  const ctx = nest.body as unknown as NestPlaybackContext;
  return NextResponse.json(
    {
      courseId: ctx.courseId,
      lessonId: ctx.lessonId,
      playbackProvider: ctx.playbackProvider,
      videoAssetId: ctx.videoAssetId,
      canCreateDxVodSession: ctx.canCreateDxVodSession,
      accessChannelHint: ctx.accessChannelHint,
    },
    { status: 200, headers: { "Cache-Control": "private, no-store" } },
  );
}
