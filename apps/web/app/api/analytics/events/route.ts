import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "../../../../lib/auth-constants";

export async function POST(request: Request) {
  const body = await request.text();
  if (!body || body.length > 16_384) {
    return NextResponse.json({ message: "بدنه نامعتبر است." }, { status: 400 });
  }

  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  const forwarded =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    ("ip" in request && typeof (request as { ip?: string }).ip === "string"
      ? (request as { ip: string }).ip
      : "") ||
    "";
  const res = await fetch(`${apiBaseUrl()}/analytics/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token
        ? {
            Authorization: `Bearer ${token}`,
            "x-session-token": token,
          }
        : {}),
      "user-agent": request.headers.get("user-agent") ?? "",
      ...(forwarded ? { "x-forwarded-for": forwarded } : {}),
    },
    body,
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({ message: "خطای سرور" }));
  return NextResponse.json(data, { status: res.status });
}
