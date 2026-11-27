import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { apiBaseUrl } from "../../../../lib/auth-constants";
import { assertSameOrigin } from "../../../../lib/csrf";
import { OWNER_MARKER_COOKIE } from "../../../../lib/owner-marker";
import {
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "../../../../lib/session-cookie";

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;

  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    await fetch(`${apiBaseUrl()}/identity/logout`, {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
      },
    }).catch(() => undefined);
  }

  const res = NextResponse.json({ ok: true });
  const clear = { ...sessionCookieOptions(), maxAge: 0 };
  res.cookies.set(SESSION_COOKIE_NAME, "", clear);
  res.cookies.set(OWNER_MARKER_COOKIE, "", clear);
  return res;
}
