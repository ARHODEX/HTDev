import { proxyAdminJson } from "../../../../../../../lib/admin-proxy";

type Ctx = { params: Promise<{ lessonId: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const { lessonId } = await ctx.params;
  return proxyAdminJson(
    request,
    `/admin/vod-migration/lessons/${encodeURIComponent(lessonId)}/readiness`,
    "GET",
  );
}
