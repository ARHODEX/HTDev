import { proxyAdminJson } from "../../../../../../lib/admin-proxy";

export async function GET(request: Request) {
  return proxyAdminJson(request, "/admin/ai-studio/competitors/comparison", "GET");
}
