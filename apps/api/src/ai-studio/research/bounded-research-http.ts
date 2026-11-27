import type { IncomingMessage } from "node:http";

import {
  openResearchResponse,
  readBoundedResearchBody,
  withAbort,
} from "./research-network";

import {
  assertSafeResearchUrl,
} from "./ssrf-guard";

type ResearchTransport = (
  url: URL,
  signal: AbortSignal,
) => Promise<IncomingMessage>;

export type BoundedHttpOptions = {
  maxBytes?: number;
  timeoutMs?: number;
  firstPartyOnly?: boolean;
  readBody?: boolean;
};

export type BoundedHttpResponse = {
  ok: boolean;
  status: number;
  headers: Headers;
  text(): Promise<string>;
};

export async function boundedResearchHttp(
  rawUrl: string,
  options: BoundedHttpOptions = {},
  transport: ResearchTransport = openResearchResponse,
): Promise<BoundedHttpResponse> {
  const checked = assertSafeResearchUrl(rawUrl);

  if (!checked.ok) {
    throw new Error(checked.reason);
  }

  if (
    options.firstPartyOnly &&
    checked.hostname !== "dxcode.ir" &&
    checked.hostname !== "www.dxcode.ir"
  ) {
    throw new Error("FIRST_PARTY_HOST_REQUIRED");
  }

  const maxBytes = options.maxBytes ?? 500_000;
  const timeoutMs = options.timeoutMs ?? 10_000;

  if (
    !Number.isSafeInteger(maxBytes) ||
    maxBytes <= 0 ||
    maxBytes > 500_000
  ) {
    throw new Error("INVALID_RESPONSE_LIMIT");
  }

  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs <= 0 ||
    timeoutMs > 10_000
  ) {
    throw new Error("INVALID_TIMEOUT");
  }

  const signal = AbortSignal.timeout(timeoutMs);

  const response = await withAbort(
    transport(checked.url, signal),
    signal,
  );

  try {
    const status = response.statusCode ?? 0;
    const ok = status >= 200 && status < 300;

    const headers = new Headers();

    for (const [name, value] of Object.entries(
      response.headers,
    )) {
      if (typeof value === "string") {
        headers.set(name, value);
      } else if (Array.isArray(value)) {
        headers.set(name, value.join(", "));
      }
    }

    let body = "";

    if (ok && options.readBody !== false) {
      const encoding = (
        headers.get("content-encoding") ?? "identity"
      ).trim().toLowerCase();

      if (encoding !== "identity") {
        throw new Error("UNSUPPORTED_CONTENT_ENCODING");
      }

      const length = headers.get("content-length");

      if (
        length !== null &&
        (
          !/^[0-9]+$/.test(length) ||
          !Number.isSafeInteger(Number(length)) ||
          Number(length) > maxBytes
        )
      ) {
        throw new Error("RESPONSE_TOO_LARGE");
      }

      body = await withAbort(
        readBoundedResearchBody(
          response,
          maxBytes,
        ),
        signal,
      );
    }

    return {
      ok,
      status,
      headers,
      text: async () => body,
    };
  } finally {
    response.destroy();
  }
}
