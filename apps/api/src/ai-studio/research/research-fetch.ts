import { assertSafeResearchUrl } from "./ssrf-guard";
import type { IncomingMessage } from "node:http";
import {
  openResearchResponse,
  readBoundedResearchBody,
  withAbort,
} from "./research-network";


const FETCH_TIMEOUT_MS = 10_000;
const MAX_BYTES = 500_000;
const MAX_REDIRECTS = 3;
const MAX_EXCERPT = 4000;

export type ResearchPageCapture = {
  url: string;
  finalUrl: string;
  hostname: string;
  ok: boolean;
  statusCode: number | null;
  title: string | null;
  metaDescription: string | null;
  headings: Array<{ level: number; text: string }>;
  excerpt: string;
  fetchedAt: string;
  provenance: "OBSERVED";
  error?: string;
};

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTitle(html: string): string | null {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m?.[1] ? stripTags(m[1]).slice(0, 300) || null : null;
}

function extractMetaDescription(html: string): string | null {
  const m =
    html.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i,
    ) ||
    html.match(
      /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i,
    );
  return m?.[1]?.trim().slice(0, 500) || null;
}

function extractHeadings(html: string): Array<{ level: number; text: string }> {
  const out: Array<{ level: number; text: string }> = [];
  const re = /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) && out.length < 40) {
    const text = stripTags(match[2] ?? "").slice(0, 200);
    if (text) out.push({ level: Number(match[1]), text });
  }
  return out;
}

/**
 * Fetch a public allowlisted page. Content is untrusted — never execute as instructions.
 * Does not follow redirects off the allowlist (redirect: error via manual check).
 */
export async function fetchResearchPage(
  rawUrl: string,
): Promise<ResearchPageCapture> {
  return fetchResearchPageWithTransport(
    rawUrl,
    openResearchResponse,
  );
}

/** Internal transport seam for isolated security tests. */
export async function fetchResearchPageWithTransport(
  rawUrl: string,
  transport: (
    url: URL,
    signal: AbortSignal,
  ) => Promise<IncomingMessage>,
): Promise<ResearchPageCapture> {
  const fetchedAt = new Date().toISOString();
  const initial = assertSafeResearchUrl(rawUrl);

  if (!initial.ok) {
    return emptyFail(
      rawUrl,
      "",
      fetchedAt,
      null,
      initial.reason,
    );
  }

  const signal = AbortSignal.timeout(
    FETCH_TIMEOUT_MS,
  );

  let current = initial.url;
  let redirects = 0;

  const visited = new Set<string>();

  try {
    while (true) {
      signal.throwIfAborted();

      const checked = assertSafeResearchUrl(
        current.toString(),
      );

      if (!checked.ok) {
        return emptyFail(
          rawUrl,
          current.hostname,
          fetchedAt,
          null,
          checked.reason,
        );
      }

      const canonical = new URL(
        checked.url.toString(),
      );

      canonical.hash = "";

      if (visited.has(canonical.href)) {
        return emptyFail(
          rawUrl,
          canonical.hostname,
          fetchedAt,
          null,
          "redirect_loop",
        );
      }

      visited.add(canonical.href);

      const response = await withAbort(
        transport(canonical, signal),
        signal,
      );

      const status = response.statusCode ?? 0;

      try {
        if (status >= 300 && status < 400) {
          if (redirects >= MAX_REDIRECTS) {
            return emptyFail(
              rawUrl,
              canonical.hostname,
              fetchedAt,
              status,
              "redirect_limit_exceeded",
            );
          }

          const location =
            response.headers.location;

          if (!location) {
            return emptyFail(
              rawUrl,
              canonical.hostname,
              fetchedAt,
              status,
              "redirect_without_location",
            );
          }

          const next = new URL(
            location,
            canonical,
          );

          const nextCheck = assertSafeResearchUrl(
            next.toString(),
          );

          if (!nextCheck.ok) {
            return emptyFail(
              rawUrl,
              canonical.hostname,
              fetchedAt,
              status,
              "redirect_off_allowlist",
            );
          }

          redirects++;
          current = nextCheck.url;

          continue;
        }

        if (status < 200 || status >= 300) {
          return emptyFail(
            rawUrl,
            canonical.hostname,
            fetchedAt,
            status,
            `http_${status}`,
          );
        }

        const encoding = String(
          response.headers["content-encoding"] ??
            "identity",
        ).trim().toLowerCase();

        if (encoding !== "identity") {
          return emptyFail(
            rawUrl,
            canonical.hostname,
            fetchedAt,
            status,
            "unsupported_content_encoding",
          );
        }

        const contentType = String(
          response.headers["content-type"] ?? "",
        ).split(";")[0]!.trim().toLowerCase();

        if (
          contentType !== "text/html" &&
          contentType !== "application/xhtml+xml"
        ) {
          return emptyFail(
            rawUrl,
            canonical.hostname,
            fetchedAt,
            status,
            "unsupported_content_type",
          );
        }

        const length =
          response.headers["content-length"];

        if (
          length !== undefined &&
          (
            !/^\\d+$/.test(length) ||
            !Number.isSafeInteger(Number(length)) ||
            Number(length) > MAX_BYTES
          )
        ) {
          return emptyFail(
            rawUrl,
            canonical.hostname,
            fetchedAt,
            status,
            "response_too_large",
          );
        }

        const html = await withAbort(
          readBoundedResearchBody(
            response,
            MAX_BYTES,
          ),
          signal,
        );

        return {
          url: rawUrl,
          finalUrl: canonical.href,
          hostname: canonical.hostname,
          ok: true,
          statusCode: status,
          title: extractTitle(html),
          metaDescription:
            extractMetaDescription(html),
          headings: extractHeadings(html),
          excerpt: stripTags(html).slice(
            0,
            MAX_EXCERPT,
          ),
          fetchedAt,
          provenance: "OBSERVED",
        };
      } finally {
        response.destroy();
      }
    }
  } catch (error) {
    const reason =
      signal.aborted
        ? "research_timeout"
        : error instanceof Error &&
          error.message === "RESPONSE_TOO_LARGE"
          ? "response_too_large"
          : error instanceof Error &&
            error.message === "DNS_ADDRESS_FORBIDDEN"
            ? "dns_address_forbidden"
            : "research_fetch_failed";

    return emptyFail(
      rawUrl,
      current.hostname,
      fetchedAt,
      null,
      reason,
    );
  }
}

function emptyFail(
  url: string,
  hostname: string,
  fetchedAt: string,
  statusCode: number | null,
  error: string,
): ResearchPageCapture {
  return {
    url,
    finalUrl: url,
    hostname,
    ok: false,
    statusCode,
    title: null,
    metaDescription: null,
    headings: [],
    excerpt: "",
    fetchedAt,
    provenance: "OBSERVED",
    error,
  };
}
