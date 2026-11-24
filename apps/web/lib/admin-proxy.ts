import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "./auth-constants";
import { assertSameOrigin } from "./csrf";
import { purgeScopes, scopesForAdminPath } from "./site-cache";

export async function proxyAdminJson(
  request: Request,
  apiPath: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;

  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ message: "یافت نشد." }, { status: 404 });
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

  const data = await res.json().catch(() => ({ message: "خطای سرور" }));
  if (res.status === 403) {
    return NextResponse.json({ message: "مجوز این عملیات را ندارید." }, { status: 403 });
  }
  if (res.status === 401) {
    return NextResponse.json({ message: "یافت نشد." }, { status: 404 });
  }

  const headers = new Headers();
  if (res.ok && method !== "GET") {
    const purged = purgeScopes(scopesForAdminPath(apiPath));
    if (purged.length) headers.set("x-cache-purged", purged.join(","));
  }
  return NextResponse.json(data, { status: res.status, headers });
}
