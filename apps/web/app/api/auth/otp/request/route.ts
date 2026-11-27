import { NextResponse } from "next/server";
import { otpUpstream } from "../../../../../lib/otp-proxy";
import { assertSameOrigin } from "../../../../../lib/csrf";

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;

  const result = await otpUpstream(request, "request");
  if (result.error) return result.error;
  const { upstream, data } = result;
  return NextResponse.json(data, { status: upstream.status, headers: { "Cache-Control": "no-store" } });
}
