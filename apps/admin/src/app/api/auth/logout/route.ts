import { NextResponse } from "next/server";
import { apiBaseUrl } from "@/lib/auth-constants";
import {
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/session-cookie";
import { OWNER_MARKER_COOKIE } from "@/lib/owner-marker";
import { cookies } from "next/headers";

export async function POST() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    try {
      await fetch(`${apiBaseUrl()}/identity/logout`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-session-token": token,
        },
        cache: "no-store",
      });
    } catch {
      // Cookie clear below still ends the local session.
    }
  }

  const response = NextResponse.json({ ok: true });
  const opts = { ...sessionCookieOptions(), maxAge: 0 };
  response.cookies.set(SESSION_COOKIE_NAME, "", opts);
  response.cookies.set(OWNER_MARKER_COOKIE, "", opts);
  return response;
}
