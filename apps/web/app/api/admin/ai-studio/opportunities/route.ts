import { proxyAdminJson } from "../../../../../lib/admin-proxy";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const path = status
    ? `/admin/ai-studio/opportunities?status=${encodeURIComponent(status)}`
    : "/admin/ai-studio/opportunities";
  return proxyAdminJson(request, path, "GET");
}
