import { proxyAdminJson } from "@/lib/admin-proxy";

type Ctx = { params: Promise<{ path: string[] }> };

async function forward(
  request: Request,
  ctx: Ctx,
  method: "GET" | "POST" | "PATCH" | "DELETE",
) {
  const { path } = await ctx.params;
  const url = new URL(request.url);
  const qs = url.searchParams.toString();
  const apiPath = `/admin/${path.join("/")}${qs ? `?${qs}` : ""}`;
  return proxyAdminJson(request, apiPath, method);
}

export function GET(request: Request, ctx: Ctx) {
  return forward(request, ctx, "GET");
}

export function POST(request: Request, ctx: Ctx) {
  return forward(request, ctx, "POST");
}

export function PATCH(request: Request, ctx: Ctx) {
  return forward(request, ctx, "PATCH");
}

export function DELETE(request: Request, ctx: Ctx) {
  return forward(request, ctx, "DELETE");
}