import { proxyAdminJson } from "../../../../../lib/admin-proxy";
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.toString();
  return proxyAdminJson(request, `/admin/vod-ops/events${query ? `?${query}` : ""}`, "GET");
}
