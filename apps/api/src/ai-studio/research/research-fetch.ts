import { assertSafeResearchUrl } from "./ssrf-guard";

const FETCH_TIMEOUT_MS = 10_000;
const MAX_BYTES = 500_000;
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
  const checked = assertSafeResearchUrl(rawUrl);
  const fetchedAt = new Date().toISOString();
  if (!checked.ok) {
    return {
      url: rawUrl,
      finalUrl: rawUrl,
      hostname: "",
      ok: false,
      statusCode: null,
      title: null,
      metaDescription: null,
      headings: [],
      excerpt: "",
      fetchedAt,
      provenance: "OBSERVED",
      error: checked.reason,
    };
  }

  try {
    const res = await fetch(checked.url.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "User-Agent":
          "DXCodeAIStudioBot/1.0 (+https://dxcode.ir; research; respectful)",
      },
    });

    // Disallow open redirects off allowlist
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) {
        return emptyFail(rawUrl, checked.hostname, fetchedAt, res.status, "redirect_without_location");
      }
      const next = new URL(loc, checked.url);
      const nextCheck = assertSafeResearchUrl(next.toString());
      if (!nextCheck.ok) {
        return emptyFail(
          rawUrl,
          checked.hostname,
          fetchedAt,
          res.status,
          "redirect_off_allowlist",
        );
      }
      return fetchResearchPage(next.toString());
    }

    if (!res.ok) {
      return emptyFail(
        rawUrl,
        checked.hostname,
        fetchedAt,
        res.status,
        `http_${res.status}`,
      );
    }

    const buf = Buffer.from(await res.arrayBuffer());
    const html = buf.subarray(0, MAX_BYTES).toString("utf8");
    return {
      url: rawUrl,
      finalUrl: res.url || checked.url.toString(),
      hostname: checked.hostname,
      ok: true,
      statusCode: res.status,
      title: extractTitle(html),
      metaDescription: extractMetaDescription(html),
      headings: extractHeadings(html),
      excerpt: stripTags(html).slice(0, MAX_EXCERPT),
      fetchedAt,
      provenance: "OBSERVED",
    };
  } catch (error) {
    return emptyFail(
      rawUrl,
      checked.hostname,
      fetchedAt,
      null,
      error instanceof Error ? error.name : "fetch_failed",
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
