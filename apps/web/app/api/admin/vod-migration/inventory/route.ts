import { proxyAdminJson } from "../../../../../../lib/admin-proxy";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const qs = url.searchParams.toString();
  return proxyAdminJson(
    request,
    `/admin/vod-migration/inventory${qs ? `?${qs}` : ""}`,
    "GET",
  );
}
