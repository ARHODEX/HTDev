export type FetchedSource = {
  key: string;
  name: string;
  url: string;
  excerpt: string;
  ok: boolean;
};

const FETCH_TIMEOUT_MS = 8000;
const MAX_EXCERPT = 1800;

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchSourceExcerpt(input: {
  key: string;
  name: string;
  url: string;
}): Promise<FetchedSource> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
    const res = await fetch(input.url, {
      signal: ctrl.signal,
      headers: {
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
        "User-Agent": "DXCodeContentBot/1.0 (+https://dxcode.ir; weekly-journal)",
      },
      redirect: "follow",
    });
    clearTimeout(timer);
    if (!res.ok) {
      return {
        key: input.key,
        name: input.name,
        url: input.url,
        excerpt: "",
        ok: false,
      };
    }
    const raw = await res.text();
    const excerpt = stripHtml(raw).slice(0, MAX_EXCERPT);
    return {
      key: input.key,
      name: input.name,
      url: input.url,
      excerpt,
      ok: excerpt.length > 80,
    };
  } catch {
    return {
      key: input.key,
      name: input.name,
      url: input.url,
      excerpt: "",
      ok: false,
    };
  }
}
