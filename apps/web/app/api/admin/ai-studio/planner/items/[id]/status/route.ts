import { proxyAdminJson } from "../../../../../../../../lib/admin-proxy";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  return proxyAdminJson(
    request,
    `/admin/ai-studio/planner/items/${encodeURIComponent(id)}/status`,
    "POST",
  );
}
