import { proxyAdminJson } from "../../../../../lib/admin-proxy";

export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  return proxyAdminJson(request, `/admin/roles/${id}`, "PATCH");
}

export async function DELETE(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  return proxyAdminJson(request, `/admin/roles/${id}`, "DELETE");
}
