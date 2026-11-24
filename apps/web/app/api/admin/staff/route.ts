import { proxyAdminJson } from "../../../../lib/admin-proxy";

export async function GET(request: Request) {
  return proxyAdminJson(request, "/admin/staff", "GET");
}

export async function POST(request: Request) {
  return proxyAdminJson(request, "/admin/staff", "POST");
}
