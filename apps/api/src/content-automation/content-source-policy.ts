import { isIP } from "node:net";

import type {
  SsrfCheckResult,
} from "../ai-studio/research/ssrf-guard";

export const CONTENT_SOURCE_HOSTS = new Set([
  "docs.python.org",
  "fastapi.tiangolo.com",
  "docs.pytest.org",
  "docs.flutter.dev",
  "riverpod.dev",
  "pub.dev",
  "owasp.org",
  "cheatsheetseries.owasp.org",
]);

export function assertSafeContentSourceUrl(
  raw: string,
): SsrfCheckResult {
  if (
    typeof raw !== "string" ||
    raw.length > 4096
  ) {
    return {
      ok: false,
      reason: "invalid_url",
    };
  }

  let url: URL;

  try {
    url = new URL(raw);
  } catch {
    return {
      ok: false,
      reason: "invalid_url",
    };
  }

  if (url.protocol !== "https:") {
    return {
      ok: false,
      reason: "https_only",
    };
  }

  if (url.port && url.port !== "443") {
    return {
      ok: false,
      reason: "port_forbidden",
    };
  }

  if (url.username || url.password) {
    return {
      ok: false,
      reason: "credentials_forbidden",
    };
  }

  const hostname = url.hostname.toLowerCase();

  if (
    !hostname ||
    hostname.includes("[") ||
    isIP(hostname) ||
    !hostname.includes(".") ||
    hostname.endsWith(".") ||
    !/^[a-z0-9.-]+$/.test(hostname) ||
    /(?:^|\.)(localhost|local|internal|test|invalid|onion|lan|home|arpa)$/.test(
      hostname,
    )
  ) {
    return {
      ok: false,
      reason: "hostname_forbidden",
    };
  }

  if (!CONTENT_SOURCE_HOSTS.has(hostname)) {
    return {
      ok: false,
      reason: "host_not_allowlisted",
    };
  }

  url.hash = "";

  return {
    ok: true,
    url,
    hostname,
  };
}
