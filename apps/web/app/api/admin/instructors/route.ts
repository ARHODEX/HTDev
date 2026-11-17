import { proxyAdminJson } from "../../../../lib/admin-proxy";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q");
  const suffix = q ? `?q=${encodeURIComponent(q)}` : "";
  return proxyAdminJson(request, `/admin/instructors${suffix}`, "GET");
}

export async function POST(request: Request) {
  return proxyAdminJson(request, "/admin/instructors", "POST");
}
