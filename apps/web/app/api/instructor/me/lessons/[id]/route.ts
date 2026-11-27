import { proxyInstructorJson } from "../../../../../../lib/instructor-proxy";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return proxyInstructorJson(request, "/instructor/me/lessons/" + encodeURIComponent(id), "PATCH");
}
