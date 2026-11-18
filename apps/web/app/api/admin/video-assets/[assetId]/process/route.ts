import { proxyAdminJson } from "../../../../../../lib/admin-proxy";

type Ctx = { params: Promise<{ assetId: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const { assetId } = await ctx.params;
  return proxyAdminJson(
    request,
    `/admin/video-assets/${encodeURIComponent(assetId)}/process`,
    "POST",
  );
}
