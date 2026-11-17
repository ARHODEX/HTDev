import { proxyInstructorJson } from "../../../../../../../lib/instructor-proxy";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ jobId: string }> },
) {
  const { jobId } = await ctx.params;
  return proxyInstructorJson(
    request,
    `/instructor/me/video-jobs/${encodeURIComponent(jobId)}/cancel`,
    "POST",
  );
}
