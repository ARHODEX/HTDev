import { handleBffMediaRequest } from "../../../../../../../../../lib/vod/bff-media-handler";
import { vodError } from "../../../../../../../../../lib/vod/bff-errors";
import {
  assertSafeSegment,
  assertSafeVariant,
  MediaPathError,
} from "../../../../../../../../../lib/vod/media-path";

type Ctx = {
  params: Promise<{ sessionId: string; variant: string; segment: string }>;
};

/** GET /api/vod/delivery/sessions/:sessionId/media/:variant/:segment */
export async function GET(_request: Request, ctx: Ctx) {
  const { sessionId, variant, segment } = await ctx.params;
  try {
    const v = assertSafeVariant(variant);
    const s = assertSafeSegment(segment);
    return handleBffMediaRequest({
      sessionId,
      kind: "media",
      relativePath: `${v}/${s}`,
    });
  } catch (err) {
    if (err instanceof MediaPathError) return vodError(400, "invalid_request");
    throw err;
  }
}
