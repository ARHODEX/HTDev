import { NextResponse } from "next/server";
import { requireAppSession } from "../../../../../../../lib/vod/bff-auth";
import { mapNestError, vodError } from "../../../../../../../lib/vod/bff-errors";
import { nestVodFetch } from "../../../../../../../lib/vod/nest-client";
import { looksLikeOpaqueId } from "../../../../../../../lib/vod/session-ops";

type Ctx = { params: Promise<{ courseId: string }> };

/** GET /api/vod/progress/courses/:courseId/summary */
export async function GET(_request: Request, ctx: Ctx) {
  const auth = await requireAppSession();
  if (!auth.ok) return auth.response;

  const { courseId } = await ctx.params;
  if (!looksLikeOpaqueId(courseId)) {
    return vodError(400, "invalid_request");
  }

  const nest = await nestVodFetch(
    auth.token,
    `/vod/progress/courses/${encodeURIComponent(courseId)}/summary`,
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
