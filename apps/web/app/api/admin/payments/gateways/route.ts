import { proxyAdminJson } from "../../../../../lib/admin-proxy";
export async function PATCH(request: Request) {
  return proxyAdminJson(request, "/admin/payments/gateways", "PATCH");
}
