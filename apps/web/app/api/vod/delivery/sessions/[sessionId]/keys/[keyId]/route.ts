import { handleBffMediaRequest } from "../../../../../../../../lib/vod/bff-media-handler";

type Ctx = { params: Promise<{ sessionId: string; keyId: string }> };

/** GET /api/vod/delivery/sessions/:sessionId/keys/:keyId — raw AES-128 bytes */
export async function GET(_request: Request, ctx: Ctx) {
  const { sessionId, keyId } = await ctx.params;
  return handleBffMediaRequest({
    sessionId,
    kind: "key",
    keyId,
  });
}
