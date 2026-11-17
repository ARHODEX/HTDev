import { NextResponse } from "next/server";
import {
  requireAppSession,
  requireSameOrigin,
} from "../../../../../../lib/vod/bff-auth";
import { mapNestError, vodError } from "../../../../../../lib/vod/bff-errors";
import { getCredential } from "../../../../../../lib/vod/credential-store";
import { nestVodFetch } from "../../../../../../lib/vod/nest-client";
import { looksLikeOpaqueId } from "../../../../../../lib/vod/session-ops";

type Ctx = { params: Promise<{ lessonId: string }> };

/**
 * GET /api/vod/progress/lessons/:lessonId?courseId=
 */
export async function GET(request: Request, ctx: Ctx) {
  const auth = await requireAppSession();
  if (!auth.ok) return auth.response;

  const { lessonId } = await ctx.params;
  const courseId = new URL(request.url).searchParams.get("courseId") ?? "";
  if (!looksLikeOpaqueId(lessonId) || !looksLikeOpaqueId(courseId)) {
    return vodError(400, "invalid_request");
  }

  const nest = await nestVodFetch(
    auth.token,
    `/vod/progress/lessons/${encodeURIComponent(lessonId)}?courseId=${encodeURIComponent(courseId)}`,
    { method: "GET" },
  );
  if (!nest.ok) {
    return mapNestError(nest.status, nest.body as { message?: string });
  }
  return NextResponse.json(nest.body, {
    status: 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}

/**
 * PUT /api/vod/progress/lessons/:lessonId
 * DX_VOD: client sends sessionId; BFF attaches sessionToken from Redis only.
 */
export async function PUT(request: Request, ctx: Ctx) {
  const blocked = await requireSameOrigin(request);
  if (blocked) return blocked;

  const auth = await requireAppSession();
  if (!auth.ok) return auth.response;

  const { lessonId } = await ctx.params;
  if (!looksLikeOpaqueId(lessonId)) {
    return vodError(400, "invalid_request");
  }

  let body: {
    courseId?: unknown;
    positionSeconds?: unknown;
    revision?: unknown;
    sessionId?: unknown;
    sessionToken?: unknown;
    clientDurationSeconds?: unknown;
    completed?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return vodError(400, "invalid_request");
  }

  if (body.sessionToken !== undefined || body.completed !== undefined) {
    return vodError(400, "invalid_request");
  }
  if (!looksLikeOpaqueId(body.courseId)) {
    return vodError(400, "invalid_request");
  }
  if (
    typeof body.positionSeconds !== "number" ||
    !Number.isFinite(body.positionSeconds)
  ) {
    return vodError(400, "invalid_request");
  }

  const courseId = body.courseId;
  let sessionToken: string | undefined;
  const sessionId =
    typeof body.sessionId === "string" && looksLikeOpaqueId(body.sessionId)
      ? body.sessionId
      : undefined;

  if (sessionId) {
    let entry;
    try {
      entry = await getCredential(auth.user.id, sessionId);
    } catch {
      return vodError(503, "storage_unavailable");
    }
    if (!entry) {
      return vodError(404, "session_missing");
    }
    if (
      entry.lessonId !== lessonId ||
      entry.courseId !== courseId ||
      entry.userId !== auth.user.id
    ) {
      return vodError(403, "forbidden");
    }
    sessionToken = entry.sessionToken;
  }

  const nest = await nestVodFetch(
    auth.token,
    `/vod/progress/lessons/${encodeURIComponent(lessonId)}`,
    {
      method: "PUT",
      body: {
        courseId,
        positionSeconds: body.positionSeconds,
        ...(typeof body.revision === "number"
          ? { revision: body.revision }
          : {}),
        ...(sessionId && sessionToken
          ? { sessionId, sessionToken }
          : {}),
      },
    },
  );

  if (!nest.ok) {
    if (nest.status === 409) {
      return NextResponse.json(nest.body, {
        status: 409,
        headers: { "Cache-Control": "private, no-store" },
      });
    }
    return mapNestError(nest.status, nest.body as { message?: string });
  }

  return NextResponse.json(nest.body, {
    status: 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}
