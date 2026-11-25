import createMiddleware from "next-intl/middleware";

import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Include `/` — with `basePath: "/admin"` that is the public `/admin` home.
  // Without it, next-intl never rewrites → default Next.js English 404.
  matcher: ["/", "/((?!api/|_next|_vercel|.*\\..*).*)"],
};
