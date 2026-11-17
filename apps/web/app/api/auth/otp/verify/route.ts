import { NextResponse } from "next/server";
import { apiBaseUrl } from "../../../../../lib/auth-constants";
import { assertSameOrigin } from "../../../../../lib/csrf";
import {
  OWNER_MARKER_COOKIE,
  createOwnerMarker,
} from "../../../../../lib/owner-marker";
import {
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "../../../../../lib/session-cookie";

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;

  const body = await request.json();
  const upstream = await fetch(`${apiBaseUrl()}/identity/otp/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    return NextResponse.json(data, { status: upstream.status });
  }

  const sessionToken =
    upstream.headers.get("x-session-token") ||
    (typeof data.sessionToken === "string" ? data.sessionToken : null);
  if (!sessionToken) {
    return NextResponse.json(
      { message: "نشست برقرار نشد." },
      { status: 502 },
    );
  }

  const response = NextResponse.json({ user: data.user });
  const cookieOptions = sessionCookieOptions(
    data.expiresAt ? new Date(data.expiresAt as string) : undefined,
  );
  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, cookieOptions);

  const role = (data.user as { role?: string } | undefined)?.role;
  if (role === "OWNER") {
    const marker = await createOwnerMarker(sessionToken);
    if (marker) {
      response.cookies.set(OWNER_MARKER_COOKIE, marker, {
        ...cookieOptions,
        maxAge: cookieOptions.maxAge ?? 60 * 60 * 12,
      });
    }
  } else {
    response.cookies.set(OWNER_MARKER_COOKIE, "", {
      ...cookieOptions,
      maxAge: 0,
    });
  }
  return response;
}
