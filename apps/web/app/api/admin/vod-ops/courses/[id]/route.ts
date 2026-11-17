import { proxyAdminJson } from "../../../../../../lib/admin-proxy";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return proxyAdminJson(
    request,
    `/admin/vod-ops/courses/${encodeURIComponent(id)}`,
    "GET",
  );
}
