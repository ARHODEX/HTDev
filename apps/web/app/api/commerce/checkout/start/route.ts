import { readBoundedInternalJson } from "../../../../../lib/internal-request-body";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "../../../../../lib/auth-constants";
import { assertSameOrigin } from "../../../../../lib/csrf";

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;

  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ message: "ورود لازم است." }, { status: 401 });
  }

  let body: unknown;

  try {
    body = await readBoundedInternalJson(
      request,
      8192,
    );
  } catch (error) {
    const oversized =
      error instanceof Error &&
      error.message === "BODY_TOO_LARGE";

    return NextResponse.json(
      {
        message: oversized
          ? "حجم درخواست بیش از حد مجاز است."
          : "درخواست نامعتبر است.",
      },
      {
        status: oversized ? 413 : 400,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body)
  ) {
    return NextResponse.json(
      { message: "درخواست نامعتبر است." },
      {
        status: 400,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const upstream = await fetch(`${apiBaseUrl()}/commerce/checkout/start`, {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(45_000),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "x-session-token": token,
    },
    body: JSON.stringify(body),
  });

  const data = await upstream.json().catch(() => ({}));
  return NextResponse.json(data, { status: upstream.status });
}
