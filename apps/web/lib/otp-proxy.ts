import { forwardClientIdentity, correlationHeaders } from "@zharfa/config/client-ip";
import { NextResponse } from "next/server";
import { apiBaseUrl } from "./auth-constants";
import { randomUUID } from "node:crypto";

/** Bounded, no-cache auth transport. Never return raw transport exceptions. */
export async function otpUpstream(request: Request, operation: "request" | "verify" | "status") {
  const requestId = randomUUID();
  let body: unknown;
  try { body = await request.json(); } catch {
    return { error: NextResponse.json({ code: "INVALID_REQUEST", message: "اطلاعات درخواست معتبر نیست.", statusCode: 400, requestId, retryable: false }, { status: 400, headers: { "X-Request-ID": requestId, "Cache-Control": "no-store" } }) };
  }
  try {
    const upstream = await fetch(`${apiBaseUrl()}/identity/otp/${operation}`, {
      method: "POST", headers: { "Content-Type": "application/json", ...forwardClientIdentity(request.headers), ...correlationHeaders(requestId) },
      body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(15_000),
    });
    const data = await upstream.json();
    return { upstream, data };
  } catch {
    console.error(JSON.stringify({ requestId, service: "web", operation: `otp.${operation}`, code: "AUTH_UNAVAILABLE", status: 503 }));
    return { error: NextResponse.json({ code: "AUTH_UNAVAILABLE", message: "ارتباط با سرویس ورود برقرار نشد. دوباره تلاش کنید.", statusCode: 503, requestId, retryable: true }, { status: 503, headers: { "X-Request-ID": requestId, "Cache-Control": "no-store" } }) };
  }
}
