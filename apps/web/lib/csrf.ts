/**
 * Same-origin check for cookie-authenticated BFF mutations.
 *
 * Session cookie is SameSite=Lax (primary CSRF mitigation). This Origin/Referer
 * check is defense-in-depth for same-site cross-origin POSTs and misconfigured
 * clients. Skipped when Origin/Referer are both absent (some same-origin
 * navigations / older clients) only in development.
 */

import { siteUrl } from "./site-url";

function allowedOrigins(): string[] {
  const primary = siteUrl();
  const extras = (process.env.WEB_ORIGIN ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);
  const origins = [primary, ...extras];
  if (process.env.NODE_ENV !== "production") {
    for (const origin of [...origins]) {
      try {
        const url = new URL(origin);
        if (url.hostname === "localhost") url.hostname = "127.0.0.1";
        else if (url.hostname === "127.0.0.1") url.hostname = "localhost";
        else continue;
        origins.push(url.origin);
      } catch {
        /* ignore malformed configured origins */
      }
    }
  }
  return Array.from(new Set(origins));
}

function originFromUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function assertSameOrigin(request: Request): Response | null {
  const allowed = allowedOrigins();
  const rawOrigin = request.headers.get("origin");
  const origin = originFromUrl(rawOrigin);

  if (
    rawOrigin !== null &&
    (!origin || rawOrigin !== origin)
  ) {
    return Response.json(
      { message: "Invalid origin", error: "Forbidden" },
      { status: 403 },
    );
  }

  const referer = originFromUrl(request.headers.get("referer"));
  const candidate = origin ?? referer;

  if (!candidate) {
    if (process.env.NODE_ENV === "production") {
      return Response.json(
        { code: "ORIGIN_REQUIRED", message: "درخواست معتبر نیست. صفحه را تازه کنید و دوباره تلاش کنید.", error: "Forbidden" },
        { status: 403 },
      );
    }
    return null;
  }

  if (!allowed.includes(candidate)) {
    return Response.json(
      { code: "ORIGIN_BLOCKED", message: "درخواست از این نشانی مجاز نیست. از نشانی اصلی سایت وارد شوید.", error: "Forbidden" },
      { status: 403 },
    );
  }
  return null;
}
