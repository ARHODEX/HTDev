import { handleBffMediaRequest } from "../../../../../../../../../../lib/vod/bff-media-handler";
import { vodError } from "../../../../../../../../../../lib/vod/bff-errors";
import {
  assertSafeVariant,
  MediaPathError,
} from "../../../../../../../../../../lib/vod/media-path";

type Ctx = { params: Promise<{ sessionId: string; variant: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const { sessionId, variant } = await ctx.params;
  try {
    const v = assertSafeVariant(variant);
    return handleBffMediaRequest({
      sessionId,
      kind: "media",
      relativePath: `${v}/index.m3u8`,
    });
  } catch (err) {
    if (err instanceof MediaPathError) return vodError(400, "invalid_request");
    throw err;
  }
}
