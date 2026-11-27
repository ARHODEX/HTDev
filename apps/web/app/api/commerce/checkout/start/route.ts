import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { correlationHeaders } from "@zharfa/config/client-ip";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "../../../../../lib/auth-constants";
import { assertSameOrigin } from "../../../../../lib/csrf";

export async function POST(request: Request) {
  const requestId = randomUUID();
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;

  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ message: "ورود لازم است." }, { status: 401 });
  }

  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ code: "INVALID_REQUEST", message: "اطلاعات درخواست معتبر نیست." }, { status: 400 });
  }
  try {
  const upstream = await fetch(`${apiBaseUrl()}/commerce/checkout/start`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "x-session-token": token,
      ...correlationHeaders(requestId),
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  const data = await upstream.json().catch(() => ({}));
  return NextResponse.json(data, { status: upstream.status });
  } catch {
    console.error(JSON.stringify({ requestId, service: "web", operation: "checkout.start", code: "PAYMENT_UNRESOLVED", status: 503 }));
    return NextResponse.json({ code: "PAYMENT_UNRESOLVED", requestId, statusCode: 503, retryable: false, message: "نتیجه درخواست پرداخت مشخص نیست. پیش از پرداخت دوباره، سفارش‌های خود را بررسی کنید." }, { status: 503, headers: { "Cache-Control": "no-store", "X-Request-ID": requestId } });
  }
}
