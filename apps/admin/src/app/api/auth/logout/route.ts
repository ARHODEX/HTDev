import { NextResponse } from "next/server";
import { apiBaseUrl } from "../../../../lib/auth-constants";
import {
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "../../../../lib/session-cookie";
import { OWNER_MARKER_COOKIE } from "../../../../lib/owner-marker";
import { cookies } from "next/headers";
import { assertSameOrigin } from "../../../../lib/csrf";

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;

  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;

  let revoked = true;

  if (token) {
    try {
      const upstream = await fetch(
        `${apiBaseUrl()}/identity/logout`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "x-session-token": token,
          },
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(5000),
        },
      );

      revoked = false;

      if (upstream.ok) {
        const payload: unknown = await upstream.json();

        revoked =
          typeof payload === "object" &&
          payload !== null &&
          "ok" in payload &&
          payload.ok === true;
      }
    } catch {
      revoked = false;
    }
  }

  const response = NextResponse.json(
    revoked
      ? { ok: true }
      : {
          ok: false,
          localSessionCleared: true,
          serverSessionRevoked: false,
          message: "Server session revocation could not be confirmed",
        },
    {
      status: revoked ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
  const opts = { ...sessionCookieOptions(), maxAge: 0 };
  response.cookies.set(SESSION_COOKIE_NAME, "", opts);
  response.cookies.set(OWNER_MARKER_COOKIE, "", opts);
  return response;
}
