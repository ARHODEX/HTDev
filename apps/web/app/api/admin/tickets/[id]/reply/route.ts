import { proxyAdminJson } from "../../../../../../lib/admin-proxy";
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return proxyAdminJson(request, `/tickets/admin/${encodeURIComponent(id)}/reply`, "POST");
}
