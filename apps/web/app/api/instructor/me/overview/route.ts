import { proxyInstructorJson } from "../../../../../lib/instructor-proxy";

export async function GET(request: Request) {
  return proxyInstructorJson(request, "/instructor/me/overview", "GET");
}
