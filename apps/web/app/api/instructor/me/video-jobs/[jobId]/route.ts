import { proxyInstructorJson } from "../../../../../../lib/instructor-proxy";

export async function GET(
  request: Request,
  ctx: { params: Promise<{ jobId: string }> },
) {
  const { jobId } = await ctx.params;
  return proxyInstructorJson(
    request,
    `/instructor/me/video-jobs/${encodeURIComponent(jobId)}`,
    "GET",
  );
}
