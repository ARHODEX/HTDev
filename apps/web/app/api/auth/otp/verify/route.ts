import { NextResponse } from "next/server";
import { otpUpstream } from "../../../../../lib/otp-proxy";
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

  const result = await otpUpstream(request, "verify");
  if (result.error) return result.error;
  const { upstream, data } = result;
  if (!upstream.ok) {
    return NextResponse.json(data, { status: upstream.status, headers: { "Cache-Control": "no-store" } });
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
