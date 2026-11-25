import type { Metadata } from "next";
import { privateMetadata } from "../../lib/seo";

/**
 * `/admin` UI is served by `@zharfa/admin` (TailAdmin + DXCodeGlassTheme)
 * via same-origin rewrite. This layout is unused when the rewrite succeeds;
 * kept so the route segment exists for tooling.
 */
export const metadata: Metadata = privateMetadata("پنل مدیریت");

export default function AdminMountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
