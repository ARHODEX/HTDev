import { proxyAdminJson } from "../../../../../lib/admin-proxy";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const qs = url.searchParams.toString();
  const path = qs ? `/admin/ai-studio/technical-audit?${qs}` : "/admin/ai-studio/technical-audit";
  return proxyAdminJson(request, path, "GET");
}

