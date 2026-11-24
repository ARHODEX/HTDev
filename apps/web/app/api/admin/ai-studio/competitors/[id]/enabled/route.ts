import { proxyAdminJson } from "../../../../../../../lib/admin-proxy";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  return proxyAdminJson(
    request,
    `/admin/ai-studio/competitors/${encodeURIComponent(id)}/enabled`,
    "POST",
  );
}
