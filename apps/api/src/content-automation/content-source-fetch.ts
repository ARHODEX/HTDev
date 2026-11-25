import type { IncomingMessage } from "node:http";

import {
  openResearchResponse,
  readBoundedResearchBody,
  withAbort,
} from "../ai-studio/research/research-network";

import {
  assertSafeContentSourceUrl,
} from "./content-source-policy";

export type FetchedSource = {
  key: string;
  name: string;
  url: string;
  excerpt: string;
  ok: boolean;
};

const FETCH_TIMEOUT_MS = 8000;
const MAX_EXCERPT = 1800;
const MAX_RESPONSE_BYTES = 500_000;
const MAX_REDIRECTS = 3;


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

type ContentSourceInput = {
  key: string;
  name: string;
  url: string;
};

type ContentTransport = (
  url: URL,
  signal: AbortSignal,
) => Promise<IncomingMessage>;

export async function fetchSourceExcerpt(
  input: ContentSourceInput,
): Promise<FetchedSource> {
  return fetchSourceExcerptWithTransport(
    input,
    (url, signal) => openResearchResponse(
      url,
      signal,
      assertSafeContentSourceUrl,
    ),
  );
}

export async function fetchSourceExcerptWithTransport(
  input: ContentSourceInput,
  transport: ContentTransport,
): Promise<FetchedSource> {
  const failed: FetchedSource = {
    key: input.key,
    name: input.name,
    url: input.url,
    excerpt: "",
    ok: false,
  };

  const initial =
    assertSafeContentSourceUrl(input.url);

  if (!initial.ok) return failed;

  const signal =
    AbortSignal.timeout(FETCH_TIMEOUT_MS);

  let current = initial.url;
  let redirects = 0;

  const visited = new Set<string>();

  try {
    while (true) {
      signal.throwIfAborted();

      const checked =
        assertSafeContentSourceUrl(current.href);

      if (!checked.ok) return failed;

      if (
        checked.hostname !== initial.hostname ||
        visited.has(checked.url.href)
      ) {
        return failed;
      }

      visited.add(checked.url.href);

      const res = await withAbort(
        transport(checked.url, signal),
        signal,
      );

      try {
        const status = res.statusCode ?? 0;

        if (status >= 300 && status < 400) {
          const location = res.headers.location;

          if (
            !location ||
            redirects >= MAX_REDIRECTS
          ) {
            return failed;
          }

          const next = assertSafeContentSourceUrl(
            new URL(
              location,
              checked.url,
            ).href,
          );

          if (
            !next.ok ||
            next.hostname !== initial.hostname
          ) {
            return failed;
          }

          current = next.url;
          redirects++;

          continue;
        }

        if (status < 200 || status >= 300) {
          return failed;
        }

        const encoding = String(
          res.headers["content-encoding"] ??
            "identity",
        ).trim().toLowerCase();

        if (encoding !== "identity") {
          return failed;
        }

        const contentType = String(
          res.headers["content-type"] ?? "",
        ).split(";")[0]!.trim().toLowerCase();

        if (
          ![
            "text/html",
            "application/xhtml+xml",
            "text/plain",
          ].includes(contentType)
        ) {
          return failed;
        }

        const length =
          res.headers["content-length"];

        if (
          length !== undefined &&
          (
            !/^[0-9]+$/.test(length) ||
            !Number.isSafeInteger(Number(length)) ||
            Number(length) > MAX_RESPONSE_BYTES
          )
        ) {
          return failed;
        }

        const raw = await withAbort(
          readBoundedResearchBody(
            res,
            MAX_RESPONSE_BYTES,
          ),
          signal,
        );

        const excerpt = stripHtml(raw).slice(
          0,
          MAX_EXCERPT,
        );

        return {
          ...failed,
          excerpt,
          ok: excerpt.length > 80,
        };
      } finally {
        res.destroy();
      }
    }
  } catch {
    return failed;
  }
}

export async function fetchSourcesBounded(
  sources: ContentSourceInput[],
  fetcher = fetchSourceExcerpt,
): Promise<FetchedSource[]> {
  const result: FetchedSource[] = [];
  const concurrency = 3;

  for (
    let offset = 0;
    offset < sources.length;
    offset += concurrency
  ) {
    const batch = sources.slice(
      offset,
      offset + concurrency,
    );

    result.push(
      ...await Promise.all(
        batch.map((source) => fetcher(source)),
      ),
    );
  }

  return result;
}
