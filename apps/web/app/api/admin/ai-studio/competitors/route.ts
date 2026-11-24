import { proxyAdminJson } from "../../../../../lib/admin-proxy";

export async function GET(request: Request) {
  return proxyAdminJson(request, "/admin/ai-studio/competitors", "GET");
}

export async function POST(request: Request) {
  return proxyAdminJson(request, "/admin/ai-studio/competitors", "POST");
}
