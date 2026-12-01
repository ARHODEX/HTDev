import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "./auth-constants";
import { assertSameOrigin } from "./csrf";

export async function proxyAdminJson(
  request: Request,
  apiPath: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
) {
  if (method !== "GET") {
    const blocked = assertSameOrigin(request);
    if (blocked) return blocked;
  }

  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ code: "NOT_FOUND" }, { status: 404 });
  }

  const body =
    method === "DELETE" || method === "GET" ? undefined : await request.text();
  const res = await fetch(`${apiBaseUrl()}${apiPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "x-session-token": token,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body && body.length > 0 ? body : undefined,
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({ code: "SERVER_ERROR" }));
  if (res.status === 403) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 });
  }
  if (res.status === 401) {
    return NextResponse.json({ code: "NOT_FOUND" }, { status: 404 });
  }
  return NextResponse.json(data, { status: res.status });
}