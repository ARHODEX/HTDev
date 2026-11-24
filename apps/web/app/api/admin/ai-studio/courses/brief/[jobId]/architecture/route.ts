import { proxyAdminJson } from "../../../../../../../../lib/admin-proxy";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ jobId: string }> },
) {
  const { jobId } = await ctx.params;
  return proxyAdminJson(
    request,
    `/admin/ai-studio/courses/brief/${encodeURIComponent(jobId)}/architecture`,
    "POST",
  );
}
