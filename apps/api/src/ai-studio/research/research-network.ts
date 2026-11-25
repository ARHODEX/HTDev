import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { BlockList, isIPv4 } from "node:net";
import { checkServerIdentity } from "node:tls";
import type { IncomingMessage } from "node:http";

import {
  assertSafeResearchUrl,
} from "./ssrf-guard";

export type ResearchUrlValidator =
  typeof assertSafeResearchUrl;

const blocked = new BlockList();

const prohibitedRanges: Array<[string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

for (const [address, prefix] of prohibitedRanges) {
  blocked.addSubnet(address, prefix, "ipv4");
}

export function isPublicResearchAddress(
  address: string,
): boolean {
  return (
    isIPv4(address) &&
    !blocked.check(address, "ipv4")
  );
}

export function selectResearchAddress(
  addresses: string[],
): string {
  if (
    addresses.length === 0 ||
    addresses.some(
      (address) =>
        !isPublicResearchAddress(address),
    )
  ) {
    throw new Error("DNS_ADDRESS_FORBIDDEN");
  }

  return addresses[0]!;
}

export function withAbort<T>(
  operation: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      operation.catch(() => undefined);
      reject(new Error("RESEARCH_TIMEOUT"));
      return;
    }

    const abort = () => {
      reject(new Error("RESEARCH_TIMEOUT"));
    };

    signal.addEventListener(
      "abort",
      abort,
      { once: true },
    );

    operation.then(
      (value) => {
        signal.removeEventListener("abort", abort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", abort);
        reject(error);
      },
    );
  });
}

export async function readBoundedResearchBody(
  stream: AsyncIterable<Uint8Array>,
  maxBytes: number,
): Promise<string> {
  if (
    !Number.isSafeInteger(maxBytes) ||
    maxBytes <= 0
  ) {
    throw new Error("INVALID_RESPONSE_LIMIT");
  }

  const chunks: Buffer[] = [];
  let received = 0;

  for await (const chunk of stream) {
    received += chunk.byteLength;

    if (received > maxBytes) {
      throw new Error("RESPONSE_TOO_LARGE");
    }

    chunks.push(Buffer.from(chunk));
  }

  return Buffer.concat(
    chunks,
    received,
  ).toString("utf8");
}

export function buildPinnedResearchOptions(
  url: URL,
  address: string,
  signal: AbortSignal,
  validateUrl: ResearchUrlValidator =
    assertSafeResearchUrl,
) {
  if (
    !validateUrl(url.toString()).ok ||
    !isPublicResearchAddress(address)
  ) {
    throw new Error("UNSAFE_RESEARCH_DESTINATION");
  }

  return {
    hostname: address,
    port: 443,
    family: 4,
    method: "GET",
    path: url.pathname + url.search,

    servername: url.hostname,
    rejectUnauthorized: true,

    checkServerIdentity: (
      _hostname: string,
      certificate: Parameters<
        typeof checkServerIdentity
      >[1],
    ) => checkServerIdentity(
      url.hostname,
      certificate,
    ),

    agent: false as const,
    signal,

    maxHeaderSize: 16 * 1024,

    headers: {
      Host: url.hostname,
      Accept:
        "text/html,application/xhtml+xml;q=0.9",
      "Accept-Encoding": "identity",
      "User-Agent": "DXCodeAIStudioBot/1.0",
      Connection: "close",
    },
  };
}

export async function openResearchResponse(
  url: URL,
  signal: AbortSignal,
  validateUrl: ResearchUrlValidator =
    assertSafeResearchUrl,
): Promise<IncomingMessage> {
  const checked = validateUrl(
    url.toString(),
  );

  if (!checked.ok) {
    throw new Error(checked.reason);
  }

  const records = await withAbort(
    lookup(checked.hostname, {
      family: 4,
      all: true,
    }),
    signal,
  );

  const address = selectResearchAddress(
    records.map((record) => record.address),
  );

  signal.throwIfAborted();

  return new Promise((resolve, reject) => {
    const req = request(
      buildPinnedResearchOptions(
        checked.url,
        address,
        signal,
        validateUrl,
      ),
      resolve,
    );

    req.once("error", reject);
    req.end();
  });
}
