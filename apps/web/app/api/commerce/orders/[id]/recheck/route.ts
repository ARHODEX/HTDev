import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { correlationHeaders } from "@zharfa/config/client-ip";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "../../../../../../lib/auth-constants";
import { assertSameOrigin } from "../../../../../../lib/csrf";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ code: "HTTP_401", message: "ورود لازم است." }, { status: 401 });
  const { id } = await params;
  const requestId = randomUUID();
  try {
    const upstream = await fetch(`${apiBaseUrl()}/commerce/orders/${encodeURIComponent(id)}/recheck`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, ...correlationHeaders(requestId) }, cache: "no-store", signal: AbortSignal.timeout(15_000),
    });
    return NextResponse.json(await upstream.json(), { status: upstream.status, headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error(JSON.stringify({ requestId, service: "web", operation: "payment.recheck", code: "PAYMENT_UNRESOLVED" }));
    return NextResponse.json({ code: "PAYMENT_UNRESOLVED", requestId, statusCode: 503, retryable: true, message: "نتیجه پرداخت هنوز مشخص نیست. دوباره پرداخت نکنید." }, { status: 503 });
  }
}
