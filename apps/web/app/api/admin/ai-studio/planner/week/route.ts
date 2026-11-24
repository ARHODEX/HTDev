import { proxyAdminJson } from "../../../../../../lib/admin-proxy";

export async function GET(request: Request) {
  const qs = new URL(request.url).search;
  return proxyAdminJson(request, `/admin/ai-studio/planner/week${qs}`, "GET");
}
