import { proxyInstructorJson } from "../../../../../../../lib/instructor-proxy";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ assetId: string }> },
) {
  const { assetId } = await ctx.params;
  return proxyInstructorJson(
    request,
    `/instructor/me/video-assets/${encodeURIComponent(assetId)}/process`,
    "POST",
  );
}
