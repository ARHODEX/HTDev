import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** Monorepo root — pnpm stores `next` under the workspace lockfile root. */
const monorepoRoot = path.join(__dirname, "../..");

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: monorepoRoot,

  /* Mounted under storefront origin as /admin (see apps/web rewrites). */
  basePath: "/admin",
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // Dev server was retaining every compiled route (RSS climbed past 3 GB).
  // Dispose inactive pages and skip the server-component HMR payload cache.
  onDemandEntries: {
    maxInactiveAge: 25_000,
    pagesBufferLength: 3,
  },
  experimental: {
    webpackMemoryOptimizations: true,
    serverComponentsHmrCache: false,
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: ["@svgr/webpack"],
    });
    return config;
  },
  images: {
    localPatterns: [
      {
        pathname: "/**",
      },
    ],
  },
  turbopack: {
    root: monorepoRoot,
    rules: {
      "*.svg": {
        loaders: ["@svgr/webpack"],
        as: "*.js",
      },
    },
  },
  // Demo TailAdmin redirects removed — DXCode IA only.
};

export default withNextIntl(nextConfig);
