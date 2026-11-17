import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "../../../../../lib/auth-constants";
import { assertSameOrigin } from "../../../../../lib/csrf";

export async function GET(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ message: "یافت نشد." }, { status: 404 });
  }
  const url = new URL(request.url);
  const qs = url.searchParams.toString();
  const res = await fetch(
    `${apiBaseUrl()}/admin/vod-ops/events${qs ? `?${qs}` : ""}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
      },
      cache: "no-store",
    },
  );
  const data = await res.json().catch(() => ({ message: "خطای سرور" }));
  if (res.status === 401 || res.status === 403) {
    return NextResponse.json({ message: "یافت نشد." }, { status: 404 });
  }
  return NextResponse.json(data, { status: res.status });
}
