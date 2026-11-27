import { NextResponse } from "next/server";
import { otpContractFailure, otpUpstream } from "../../../../../lib/otp-proxy";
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
  const { upstream, data, requestId } = result;
  if (!upstream.ok) {
    const id = typeof data?.requestId === "string" ? data.requestId : requestId;
    const error = data && typeof data === "object" && !Array.isArray(data)
      ? { code: data.code, message: data.message, statusCode: upstream.status, retryable: data.retryable, requestId: id }
      : { code: "OTP_VERIFY_FAILED", message: "تأیید درخواست ممکن نشد.", requestId: id };
    return NextResponse.json(error, {
      status: upstream.status, headers: { "Cache-Control": "no-store", "X-Request-ID": id },
    });
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return otpContractFailure(requestId, "OTP_VERIFY_RESPONSE_INVALID");
  }
  const sessionToken =
    upstream.headers.get("x-session-token") ||
    (typeof data.sessionToken === "string" ? data.sessionToken : null);
  if (!sessionToken) {
    return otpContractFailure(requestId, "OTP_SESSION_MISSING");
  }
  if (!/^[A-Za-z0-9_-]{43}$/.test(sessionToken) ||
      (data.sessionToken !== undefined && data.sessionToken !== sessionToken)) {
    return otpContractFailure(requestId, "OTP_VERIFY_RESPONSE_INVALID");
  }
  const expires = typeof data.expiresAt === "string" ? new Date(data.expiresAt) : null;
  if (!data.user || typeof data.user.id !== "string" || !data.user.id ||
      !["STUDENT", "INSTRUCTOR", "OWNER"].includes(data.user.role) ||
      !expires || !(expires.getTime() > Date.now())) {
    return otpContractFailure(requestId, "OTP_VERIFY_RESPONSE_INVALID");
  }

  const response = NextResponse.json({ user: data.user }, {
    headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
  });
  const cookieOptions = sessionCookieOptions(expires);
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
