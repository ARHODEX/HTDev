import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isAdminUiMountPath } from "./lib/admin-app-url";
import {
  fetchAdminPermissions,
  isAdminRbacV1Enabled,
} from "./lib/admin-rbac";
import { OWNER_MARKER_COOKIE } from "./lib/owner-marker";
import { safeNextPath } from "./lib/safe-path";
import { applySecurityHeaders } from "./lib/security-headers";

const SESSION_COOKIE_NAME = "zharfa_session";

async function fetchMeRole(token: string): Promise<string | null> {
  const api =
    process.env.API_INTERNAL_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://127.0.0.1:4000";
  try {
    const res = await fetch(`${api}/identity/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: { role?: string } };
    return data.user?.role ?? null;
  } catch {
    return null;
  }
}

async function isInstructorRole(token: string) {
  return (await fetchMeRole(token)) === "INSTRUCTOR";
}

/** OWNER, or STAFF when ADMIN_RBAC_V1 is on — matches layout requireAdmin. */
async function canOpenAdminUi(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const role = await fetchMeRole(token);
  if (role === "OWNER") return true;
  if (!isAdminRbacV1Enabled()) return false;
  const authz = await fetchAdminPermissions(token);
  return Boolean(authz && (authz.isOwner || authz.isStaff));
}

const SUSPICIOUS_PATH =
  /^\/(\.env|wp-admin|wp-login|phpmyadmin|\.git|backup|config\.json|actuator|server-status|vendor\/|debug\/)/i;

function reportSuspiciousProbe(request: NextRequest, pathname: string) {
  if (!SUSPICIOUS_PATH.test(pathname)) return;
  const api =
    process.env.API_INTERNAL_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://127.0.0.1:4000";
  const hook = process.env.INTERNAL_SECURITY_TOKEN?.trim();
  if (!hook) return;
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    null;
  void fetch(`${api}/internal/security/probe`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-internal-token": hook,
    },
    body: JSON.stringify({
      path: pathname,
      method: request.method,
      ip,
      userAgent: request.headers.get("user-agent"),
    }),
  }).catch(() => undefined);
}

function clearOwnerMarker(res: NextResponse) {
  res.cookies.set(OWNER_MARKER_COOKIE, "", {
    httpOnly: true,
    secure:
      process.env.NODE_ENV === "production" &&
      process.env.ALLOW_INSECURE_HTTP !== "true",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const { pathname } = request.nextUrl;
  const isDev = process.env.NODE_ENV !== "production";
  const enableHsts = process.env.ENABLE_HSTS === "true";
  reportSuspiciousProbe(request, pathname);

  // TailAdmin is same-origin at /admin (rewritten to @zharfa/admin).
  // Non-admin → plain 404 (no access/admin copy) — never bounce to :3100.
  if (isAdminUiMountPath(pathname)) {
    if (
      pathname === "/dashboard/admin" ||
      pathname.startsWith("/dashboard/admin/")
    ) {
      const target = new URL(
        pathname === "/dashboard/admin"
          ? "/admin"
          : `/admin${pathname.slice("/dashboard/admin".length)}`,
        request.url,
      );
      target.search = request.nextUrl.search;
      const redirect = NextResponse.redirect(target);
      applySecurityHeaders(redirect.headers, { pathname, isDev, enableHsts });
      return redirect;
    }

    // Static / HMR under basePath — do not hit Nest on every asset.
    const adminAsset =
      pathname.startsWith("/admin/_next") ||
      pathname.startsWith("/admin/favicon") ||
      /\.(?:js|css|map|woff2?|ttf|png|jpe?g|gif|svg|ico|webp)$/i.test(pathname);
    if (!adminAsset) {
      const allowed = await canOpenAdminUi(token);
      if (!allowed) {
        // Same as /internal-missing → notFound() → public Disinab 404.
        const rewrite = NextResponse.rewrite(
          new URL("/internal-missing", request.url),
        );
        applySecurityHeaders(rewrite.headers, { pathname, isDev, enableHsts });
        return rewrite;
      }
    }

    const response = NextResponse.next();
    applySecurityHeaders(response.headers, { pathname, isDev, enableHsts });
    return response;
  }

  // Design-system is a local playground — hide in production.
  if (
    !isDev &&
    (pathname === "/design-system" || pathname.startsWith("/design-system/"))
  ) {
    const rewrite = NextResponse.rewrite(new URL("/internal-missing", request.url));
    applySecurityHeaders(rewrite.headers, { pathname, isDev, enableHsts });
    return rewrite;
  }

  if (
    process.env.MAINTENANCE_MODE === "true" &&
    pathname !== "/maintenance" &&
    !pathname.startsWith("/api/") &&
    pathname !== "/login"
  ) {
    const redirect = NextResponse.redirect(new URL("/maintenance", request.url));
    applySecurityHeaders(redirect.headers, { pathname, isDev, enableHsts });
    return redirect;
  }

  const instructorSurface =
    pathname === "/instructor" || pathname.startsWith("/instructor/");

  if (
    (pathname.startsWith("/dashboard") ||
      pathname.startsWith("/payments") ||
      pathname.includes("/purchase") ||
      instructorSurface) &&
    !token
  ) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname + request.nextUrl.search);
    const redirect = NextResponse.redirect(login);
    applySecurityHeaders(redirect.headers, { pathname, isDev, enableHsts });
    return redirect;
  }

  if (instructorSurface && token) {
    const instructorOk = await isInstructorRole(token);
    if (!instructorOk) {
      const rewrite = NextResponse.rewrite(
        new URL("/internal-missing", request.url),
      );
      applySecurityHeaders(rewrite.headers, { pathname, isDev, enableHsts });
      return rewrite;
    }
  }

  if (
    token &&
    (pathname === "/login" || pathname === "/register") &&
    (await fetchMeRole(token)) !== null
  ) {
    const destination = new URL(safeNextPath(request.nextUrl.searchParams.get("next")), request.url);
    if (["/login", "/register"].includes(destination.pathname.replace(/\/$/, ""))) {
      destination.pathname = "/dashboard";
      destination.search = "";
    }
    const redirect = NextResponse.redirect(destination);
    applySecurityHeaders(redirect.headers, { pathname, isDev, enableHsts });
    return redirect;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  applySecurityHeaders(response.headers, { pathname, isDev, enableHsts });

  if (!token) {
    clearOwnerMarker(response);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Auth gates + security headers. Skip Next internals and static assets.
     */
    "/((?!_next/static|_next/image|favicon.ico|artwork/|media/|previews/).*)",
  ],
};
