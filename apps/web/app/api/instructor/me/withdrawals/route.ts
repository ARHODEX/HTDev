import { proxyInstructorJson } from "../../../../../lib/instructor-proxy";

export async function POST(request: Request) {
  return proxyInstructorJson(request, "/instructor/me/withdrawals", "POST");
}
