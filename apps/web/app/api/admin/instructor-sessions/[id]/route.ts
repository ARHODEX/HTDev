import { proxyAdminJson } from "../../../../../lib/admin-proxy";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminJson(
    request,
    `/admin/instructor-sessions/${encodeURIComponent(id)}`,
    "GET",
  );
}
