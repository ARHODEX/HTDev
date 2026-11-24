import { proxyAdminJson } from "../../../../../../lib/admin-proxy";

export async function GET(
  request: Request,
  ctx: { params: Promise<{ jobId: string }> },
) {
  const { jobId } = await ctx.params;
  return proxyAdminJson(
    request,
    `/admin/ai-studio/review/${encodeURIComponent(jobId)}`,
    "GET",
  );
}
