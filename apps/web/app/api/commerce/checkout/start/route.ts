import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { correlationHeaders } from "@zharfa/config/client-ip";
import { cookies } from "next/headers";

import {
  apiBaseUrl,
  SESSION_COOKIE_NAME,
} from "../../../../../lib/auth-constants";

import {
  assertSameOrigin,
} from "../../../../../lib/csrf";

import {
  readBoundedInternalJson,
} from "../../../../../lib/internal-request-body";

import {
  readCheckoutUpstream,
} from "../../../../../lib/checkout-upstream";

export const runtime = "nodejs";

function reply(
  data: Record<string, unknown>,
  status: number,
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

function uncertainResponse() {
  return reply(
    {
      code: "CHECKOUT_OUTCOME_UNKNOWN",
      message:
        "نتیجه شروع پرداخت مشخص نیست. پیش از تلاش مجدد، وضعیت سفارش‌های خود را بررسی کنید.",
    },
    503,
  );
}

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);

  if (blocked) {
    blocked.headers.set(
      "Cache-Control",
      "no-store",
    );

    return blocked;
  }

  const jar = await cookies();

  const token =
    jar.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return reply(
      { message: "ورود لازم است." },
      401,
    );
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

    return reply(
      {
        message: oversized
          ? "حجم درخواست بیش از حد مجاز است."
          : "درخواست نامعتبر است.",
      },
      oversized ? 413 : 400,
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body)
  ) {
    return reply(
      { message: "درخواست نامعتبر است." },
      400,
    );
  }

  const input = body as Record<string, unknown>;

  if (
    Object.keys(input).some(
      (key) =>
        !["courseSlug", "couponCode", "provider", "expectedAmountToman"]
          .includes(key),
    ) ||
    (input.expectedAmountToman !== undefined && (!Number.isSafeInteger(input.expectedAmountToman) || Number(input.expectedAmountToman) < 0)) ||
    typeof input.courseSlug !== "string" ||
    input.courseSlug.trim().length === 0 ||
    input.courseSlug.length > 256 ||
    (
      input.couponCode !== undefined &&
      (
        typeof input.couponCode !== "string" ||
        input.couponCode.length > 128
      )
    ) ||
    (
      input.provider !== undefined &&
      (
        typeof input.provider !== "string" ||
        input.provider.length > 64
      )
    )
  ) {
    return reply(
      { message: "اطلاعات خرید نامعتبر است." },
      400,
    );
  }

  try {
    const upstream = await fetch(
      `${apiBaseUrl()}/commerce/checkout/start`,
      {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(45_000),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "x-session-token": token,
          ...correlationHeaders(randomUUID()),
        },
        body: JSON.stringify(input),
      },
    );

    const data =
      await readCheckoutUpstream(upstream);

    if (upstream.ok) {
      if (
        typeof data.orderId !== "string" ||
        !data.orderId ||
        typeof data.redirectUrl !== "string" ||
        !data.redirectUrl ||
        data.status !== "AWAITING_GATEWAY"
      ) {
        return uncertainResponse();
      }
    }

    if (upstream.status >= 500) {
      const response: Record<string, unknown> = {
        code: "CHECKOUT_OUTCOME_UNKNOWN",
        message:
          "نتیجه شروع پرداخت مشخص نیست. پیش از تلاش مجدد وضعیت سفارش را بررسی کنید.",
      };

      if (typeof data.orderId === "string") {
        response.orderId = data.orderId;
      }

      return reply(response, 503);
    }

    return reply(data, upstream.status);
  } catch {
    return uncertainResponse();
  }
}
