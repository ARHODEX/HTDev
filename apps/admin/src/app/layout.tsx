import type { ReactNode } from "react";

/**
 * Pass-through root — document chrome lives in `[locale]/layout`.
 * Required so `app/not-found.tsx` can exist beside the locale tree.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
