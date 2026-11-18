import { proxyAdminJson } from "../../../../../../../lib/admin-proxy";

type Ctx = { params: Promise<{ assetId: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const { assetId } = await ctx.params;
  return proxyAdminJson(
    request,
    `/admin/vod-migration/video-assets/${encodeURIComponent(assetId)}/review`,
    "PATCH",
  );
}
