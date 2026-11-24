import { proxyAdminJson } from "../../../../../lib/admin-proxy";

export async function GET(request: Request) {
  return proxyAdminJson(request, "/admin/ai-studio/settings", "GET");
}

export async function PATCH(request: Request) {
  return proxyAdminJson(request, "/admin/ai-studio/settings", "PATCH");
}
