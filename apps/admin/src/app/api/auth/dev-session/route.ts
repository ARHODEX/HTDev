import { NextResponse } from "next/server";
import { apiBaseUrl } from "@/lib/auth-constants";
import {
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/session-cookie";
import {
  OWNER_MARKER_COOKIE,
  createOwnerMarker,
} from "@/lib/owner-marker";

/**
 * Dev-only: set zharfa_session from an already-issued Nest session token.
 * Used for local agent/browser login when OTP was verified against the API.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as {
    sessionToken?: string;
  } | null;
  const sessionToken = body?.sessionToken?.trim();
  if (!sessionToken) {
    return NextResponse.json({ message: "sessionToken required" }, { status: 400 });
  }

  const me = await fetch(`${apiBaseUrl()}/identity/me`, {
    headers: {
      Authorization: `Bearer ${sessionToken}`,
      "x-session-token": sessionToken,
    },
    cache: "no-store",
  });
  if (!me.ok) {
    return NextResponse.json({ message: "invalid session" }, { status: 401 });
  }
  const data = (await me.json()) as {
    user?: { role?: string };
  };

  const response = NextResponse.json({ ok: true, role: data.user?.role });
  const cookieOptions = sessionCookieOptions();
  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, cookieOptions);

  if (data.user?.role === "OWNER") {
    const marker = await createOwnerMarker(sessionToken);
    if (marker) {
      response.cookies.set(OWNER_MARKER_COOKIE, marker, {
        ...cookieOptions,
        maxAge: cookieOptions.maxAge ?? 60 * 60 * 12,
      });
    }
  }

  return response;
}
