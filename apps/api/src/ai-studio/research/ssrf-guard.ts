import { isIP } from "node:net";

/** Initial competitor + first-party allowlist (hostnames, lowercase, no port). */
export const AI_STUDIO_RESEARCH_ALLOWLIST = [
  "www.mongard.ir",
  "mongard.ir",
  "7learn.com",
  "www.7learn.com",
  "sabzlearn.ir",
  "www.sabzlearn.ir",
  "nabegheha.com",
  "www.nabegheha.com",
  "codeyad.com",
  "www.codeyad.com",
  "dxcode.ir",
  "www.dxcode.ir",
] as const;

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata",
]);

export type SsrfCheckResult =
  | { ok: true; url: URL; hostname: string }
  | { ok: false; reason: string };

/**
 * Fail-closed URL validation for research fetches.
 * Only https, allowlisted hosts, no credentials, no IP literals / private ranges.
 */
export function assertSafeResearchUrl(raw: string): SsrfCheckResult {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "invalid_url" };
  }

  if (url.protocol !== "https:") {
    return { ok: false, reason: "https_only" };
  }
  if (url.port && url.port !== "443") {
    return { ok: false, reason: "port_forbidden" };
  }

  if (url.username || url.password) {
    return { ok: false, reason: "credentials_forbidden" };
  }

  const hostname = url.hostname.toLowerCase();
  if (!hostname || BLOCKED_HOSTNAMES.has(hostname)) {
    return { ok: false, reason: "blocked_hostname" };
  }
  if (hostname.endsWith(".local") || hostname.endsWith(".internal")) {
    return { ok: false, reason: "blocked_tld" };
  }

  // Reject IP literals (v4/v6) — only public DNS names on allowlist.
  if (isIP(hostname)) {
    return { ok: false, reason: "ip_literal_forbidden" };
  }

  const allowed = AI_STUDIO_RESEARCH_ALLOWLIST.includes(
    hostname as (typeof AI_STUDIO_RESEARCH_ALLOWLIST)[number],
  );
  if (!allowed) {
    return { ok: false, reason: "host_not_allowlisted" };
  }

  return { ok: true, url, hostname };
}
