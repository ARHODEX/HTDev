import { handleBffMediaRequest } from "../../../../../../../../../lib/vod/bff-media-handler";

type Ctx = { params: Promise<{ sessionId: string }> };

/**
 * GET /api/vod/delivery/review/sessions/:sessionId/media/master.m3u8
 * Channel is derived from Redis credential accessMode — not from this path alone.
 * Route exists so rewritten playlists for review sessions stay same-origin.
 */
export async function GET(_request: Request, ctx: Ctx) {
  const { sessionId } = await ctx.params;
  return handleBffMediaRequest({
    sessionId,
    kind: "media",
    relativePath: "master.m3u8",
  });
}
