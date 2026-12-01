import { siteUrl } from "./site-url";

function allowedOrigins(): string[] {
  const primary = siteUrl();
  const extras = (process.env.WEB_ORIGIN ?? process.env.ADMIN_URL ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);
  const origins = [primary, ...extras];
  if (process.env.NODE_ENV !== "production") {
    origins.push("http://localhost:3100", "http://127.0.0.1:3100");
    for (const origin of [...origins]) {
      try {
        const url = new URL(origin);
        if (url.hostname === "localhost") url.hostname = "127.0.0.1";
        else if (url.hostname === "127.0.0.1") url.hostname = "localhost";
        else continue;
        origins.push(url.origin);
      } catch {
        /* ignore */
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
        { message: "Origin required", error: "Forbidden" },
        { status: 403 },
      );
    }
    return null;
  }

  if (!allowed.includes(candidate)) {
    return Response.json(
      { message: "Invalid origin", error: "Forbidden" },
      { status: 403 },
    );
  }
  return null;
}