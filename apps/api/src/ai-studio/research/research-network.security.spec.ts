import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { Readable } from "node:stream";
import type {
  IncomingMessage,
  IncomingHttpHeaders,
} from "node:http";

import {
  assertSafeResearchUrl,
} from "./ssrf-guard";

import {
  isPublicResearchAddress,
  selectResearchAddress,
  readBoundedResearchBody,
  buildPinnedResearchOptions,
  withAbort,
} from "./research-network";

import {
  fetchResearchPageWithTransport,
} from "./research-fetch";

describe("Research network policy", () => {
  it.each([
    "0.0.0.0",
    "10.0.0.1",
    "100.64.0.1",
    "127.0.0.1",
    "169.254.169.254",
    "172.16.0.1",
    "192.168.1.1",
    "192.0.2.1",
    "198.18.0.1",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::ffff:127.0.0.1",
    "invalid",
  ])("rejects non-public address %s", (address) => {
    expect(
      isPublicResearchAddress(address),
    ).toBe(false);
  });

  it("accepts a public IPv4 address", () => {
    expect(
      isPublicResearchAddress("8.8.8.8"),
    ).toBe(true);
  });

  it("rejects mixed public and private DNS records", () => {
    expect(() =>
      selectResearchAddress([
        "8.8.8.8",
        "127.0.0.1",
      ]),
    ).toThrow("DNS_ADDRESS_FORBIDDEN");
  });

  it("rejects empty DNS responses", () => {
    expect(() =>
      selectResearchAddress([]),
    ).toThrow("DNS_ADDRESS_FORBIDDEN");
  });

  it("rejects alternate HTTPS ports", () => {
    expect(
      assertSafeResearchUrl(
        "https://dxcode.ir:8443/",
      ),
    ).toEqual({
      ok: false,
      reason: "port_forbidden",
    });
  });

  it("pins the connection while preserving TLS hostname", () => {
    const options = buildPinnedResearchOptions(
      new URL("https://dxcode.ir/test?q=1"),
      "8.8.8.8",
      AbortSignal.timeout(1000),
    );

    expect(options).toMatchObject({
      hostname: "8.8.8.8",
      servername: "dxcode.ir",
      port: 443,
      path: "/test?q=1",
      rejectUnauthorized: true,
      headers: {
        Host: "dxcode.ir",
        "Accept-Encoding": "identity",
      },
    });
  });

  it("rejects unsafe pinned destinations", () => {
    expect(() =>
      buildPinnedResearchOptions(
        new URL("https://dxcode.ir/"),
        "127.0.0.1",
        AbortSignal.timeout(1000),
      ),
    ).toThrow();
  });

  it("rejects response streams exceeding the limit", async () => {
    await expect(
      readBoundedResearchBody(
        Readable.from([
          Buffer.alloc(32),
          Buffer.alloc(32),
        ]),
        50,
      ),
    ).rejects.toThrow("RESPONSE_TOO_LARGE");
  });

  it("accepts a bounded response stream", async () => {
    await expect(
      readBoundedResearchBody(
        Readable.from([
          Buffer.from("hello"),
          Buffer.from(" world"),
        ]),
        50,
      ),
    ).resolves.toBe("hello world");
  });

  it("rejects operations after cancellation", async () => {
    const controller = new AbortController();

    const pending = withAbort(
      new Promise<void>(() => {}),
      controller.signal,
    );

    controller.abort();

    await expect(pending)
      .rejects.toThrow("RESEARCH_TIMEOUT");
  });
});

function response(
  status: number,
  headers: IncomingHttpHeaders = {},
  body = "",
): IncomingMessage {
  return Object.assign(
    Readable.from([Buffer.from(body)]),
    {
      statusCode: status,
      headers,
    },
  ) as unknown as IncomingMessage;
}

describe("Bounded research response handling", () => {
  it("accepts a legitimate HTML response", async () => {
    const transport = vi.fn().mockResolvedValue(
      response(
        200,
        { "content-type": "text/html" },
        "<title>Example</title><h1>Research</h1>",
      ),
    );

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.ok).toBe(true);
    expect(result.title).toBe("Example");
  });

  it("rejects off-allowlist redirects", async () => {
    const transport = vi.fn().mockResolvedValue(
      response(302, {
        location: "https://example.invalid/",
      }),
    );

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.ok).toBe(false);
    expect(result.error)
      .toBe("redirect_off_allowlist");

    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("rejects redirect loops", async () => {
    const transport = vi.fn().mockResolvedValue(
      response(302, { location: "/" }),
    );

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.error).toBe("redirect_loop");
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("bounds redirect chains and shares a single deadline", async () => {
    let redirects = 0;

    const transport = vi.fn(
      async (_url: URL, _signal: AbortSignal) =>
        response(302, {
          location: `/page-${++redirects}`,
        }),
    );

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.error)
      .toBe("redirect_limit_exceeded");

    expect(transport).toHaveBeenCalledTimes(4);

    const signals = transport.mock.calls.map(
      (call) => call[1],
    );

    expect(new Set(signals).size).toBe(1);
  });

  it("rejects oversized declared response bodies", async () => {
    const transport = vi.fn().mockResolvedValue(
      response(200, {
        "content-type": "text/html",
        "content-length": "500001",
      }),
    );

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.error).toBe("response_too_large");
  });

  it("rejects oversized streamed response bodies", async () => {
    const transport = vi.fn().mockResolvedValue(
      response(
        200,
        { "content-type": "text/html" },
        "a".repeat(500001),
      ),
    );

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.error).toBe("response_too_large");
  });

  it("rejects compressed responses", async () => {
    const transport = vi.fn().mockResolvedValue(
      response(200, {
        "content-type": "text/html",
        "content-encoding": "gzip",
      }),
    );

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.error)
      .toBe("unsupported_content_encoding");
  });

  it("rejects non-HTML responses", async () => {
    const transport = vi.fn().mockResolvedValue(
      response(200, {
        "content-type": "application/octet-stream",
      }),
    );

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.error)
      .toBe("unsupported_content_type");
  });

  it("preserves original URL provenance after redirects", async () => {
    const transport = vi.fn()
      .mockResolvedValueOnce(
        response(302, {
          location: "/destination",
        }),
      )
      .mockResolvedValueOnce(
        response(
          200,
          { "content-type": "text/html" },
          "<title>Destination</title>",
        ),
      );

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.ok).toBe(true);
    expect(result.url).toBe("https://dxcode.ir/");
    expect(result.finalUrl)
      .toBe("https://dxcode.ir/destination");
  });
});


describe("Research response lifecycle security", () => {
  it("accepts a valid declared content length", async () => {
    const html = "<title>Valid response</title>";

    const incoming = response(
      200,
      {
        "content-type": "text/html",
        "content-length": String(Buffer.byteLength(html)),
      },
      html,
    );

    const transport = vi.fn()
      .mockResolvedValue(incoming);

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.ok).toBe(true);
    expect(result.title).toBe("Valid response");
    expect(incoming.destroyed).toBe(true);
  });

  it("destroys rejected response streams", async () => {
    const incoming = response(
      200,
      {
        "content-type": "application/octet-stream",
      },
      "synthetic binary response",
    );

    const transport = vi.fn()
      .mockResolvedValue(incoming);

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.ok).toBe(false);
    expect(result.error)
      .toBe("unsupported_content_type");

    expect(incoming.destroyed).toBe(true);
  });

  it("destroys redirect responses", async () => {
    const incoming = response(
      302,
      {
        location: "https://example.invalid/",
      },
    );

    const transport = vi.fn()
      .mockResolvedValue(incoming);

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.ok).toBe(false);
    expect(incoming.destroyed).toBe(true);
  });

  it("destroys oversized streamed responses", async () => {
    const incoming = response(
      200,
      {
        "content-type": "text/html",
      },
      "a".repeat(500001),
    );

    const transport = vi.fn()
      .mockResolvedValue(incoming);

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.error)
      .toBe("response_too_large");

    expect(incoming.destroyed).toBe(true);
  });

  it("rejects malformed declared content lengths", async () => {
    const incoming = response(
      200,
      {
        "content-type": "text/html",
        "content-length": "12invalid",
      },
    );

    const transport = vi.fn()
      .mockResolvedValue(incoming);

    const result =
      await fetchResearchPageWithTransport(
        "https://dxcode.ir/",
        transport,
      );

    expect(result.ok).toBe(false);
    expect(incoming.destroyed).toBe(true);
  });
});
