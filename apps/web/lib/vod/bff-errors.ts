import { NextResponse } from "next/server";
import { redactVodSecrets } from "./credential-crypto";

export type VodBffErrorCode =
  | "unauthenticated"
  | "invalid_request"
  | "forbidden"
  | "not_found"
  | "session_missing"
  | "session_invalid"
  | "session_expired"
  | "session_revoked"
  | "concurrent_limit"
  | "nest_unavailable"
  | "storage_unavailable"
  | "renewal_failed"
  | "csrf";

const SAFE_MESSAGES: Record<VodBffErrorCode, string> = {
  unauthenticated: "ورود لازم است.",
  invalid_request: "درخواست نامعتبر است.",
  forbidden: "دسترسی مجاز نیست.",
  not_found: "یافت نشد.",
  session_missing: "نشست پخش یافت نشد.",
  session_invalid: "نشست پخش نامعتبر است.",
  session_expired: "نشست پخش منقضی شده است.",
  session_revoked: "نشست پخش لغو شده است.",
  concurrent_limit: "حداکثر نشست همزمان پر است.",
  nest_unavailable: "سرویس پخش موقتاً در دسترس نیست.",
  storage_unavailable: "ذخیرهٔ امن نشست در دسترس نیست.",
  renewal_failed: "تمدید نشست پخش ناموفق بود؛ نشست قبلی حفظ شد.",
  csrf: "درخواست رد شد.",
};

export function vodError(
  status: number,
  code: VodBffErrorCode,
  message?: string,
): NextResponse {
  const safe = message ? redactVodSecrets(message) : SAFE_MESSAGES[code];
  return NextResponse.json(
    { error: code, message: safe },
    {
      status,
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}

/** Map Nest status + body message to safe BFF response (never forward tokens). */
export function mapNestError(
  status: number,
  body: { message?: string | string[]; error?: string },
): NextResponse {
  const raw = Array.isArray(body.message)
    ? body.message.join(" ")
    : typeof body.message === "string"
      ? body.message
      : "";
  const lower = raw.toLowerCase();

  if (status === 401) {
    return vodError(401, "unauthenticated");
  }
  if (status === 400) {
    return vodError(400, "invalid_request");
  }
  if (status === 404) {
    return vodError(404, "not_found", raw || undefined);
  }
  if (status === 403) {
    if (lower.includes("منقضی") || lower.includes("expired")) {
      return vodError(403, "session_expired");
    }
    if (lower.includes("لغو") || lower.includes("revok")) {
      return vodError(403, "session_revoked");
    }
    if (lower.includes("همزمان") || lower.includes("concurrent")) {
      return vodError(403, "concurrent_limit");
    }
    return vodError(403, "forbidden", raw || undefined);
  }
  if (status === 429) {
    return NextResponse.json(
      { error: "rate_limited", message: "تعداد درخواست‌ها زیاد است." },
      { status: 429, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  if (status >= 500) {
    return vodError(503, "nest_unavailable");
  }
  return vodError(status >= 400 ? status : 502, "nest_unavailable");
}
