import { proxyInstructorJson } from "../../../../../lib/instructor-proxy";

export async function GET(request: Request) {
  return proxyInstructorJson(request, "/instructor/me/bank-accounts", "GET");
}

export async function POST(request: Request) {
  return proxyInstructorJson(request, "/instructor/me/bank-accounts", "POST");
}
