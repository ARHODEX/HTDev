import { notFound } from "next/navigation";

/**
 * Legacy path for non-admin `/admin` hits.
 * Middleware now rewrites to `/internal-missing`; keep this as an identical 404.
 */
export default function UnavailablePage() {
  notFound();
}
