import type { NextConfig } from "next";

function adminInternalOrigin(): string {
  const raw =
    process.env.ADMIN_INTERNAL_URL?.trim() || "http://localhost:3100";
  return raw.replace(/\/$/, "");
}

const nextConfig: NextConfig = {
  transpilePackages: ["@zharfa/ui"],
  poweredByHeader: false,
  output: "standalone",
  experimental: {
    optimizePackageImports: ["@zharfa/ui"],
  },
  /**
   * Same-origin TailAdmin: browser stays on :3000 `/admin/*`.
   * `@zharfa/admin` runs with `basePath: "/admin"` on loopback (default :3100).
   * `/api/admin/*` stays on this app (BFF) — not rewritten.
   */
  async rewrites() {
    const origin = adminInternalOrigin();
    return {
      beforeFiles: [
        {
          source: "/admin",
          destination: `${origin}/admin`,
        },
        {
          source: "/admin/:path*",
          destination: `${origin}/admin/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
