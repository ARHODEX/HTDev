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
  assertSafeContentSourceUrl,
} from "./content-source-policy";

import {
  fetchSourceExcerptWithTransport,
  fetchSourcesBounded,
} from "./content-source-fetch";

import {
  buildPinnedResearchOptions,
} from "../ai-studio/research/research-network";

import {
  verifyInternalToken,
} from "./internal-token";

const source = {
  key: "synthetic",
  name: "Synthetic Source",
  url: "https://docs.python.org/article",
};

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

describe("Content source URL security", () => {
  it.each([
    "http://example.com",
    "file:///etc/passwd",
    "https://localhost/",
    "https://127.0.0.1/",
    "https://[::1]/",
    "https://169.254.169.254/",
    "https://service.internal/",
    "https://service.local/",
    "https://example.com:8443/",
    "https://user:password@example.com/",
    "https://example.com./",
    "https://singlelabel/",
    "",
  ])("rejects unsafe URL %s", (url) => {
    expect(
      assertSafeContentSourceUrl(url).ok,
    ).toBe(false);
  });

  it("supports public HTTPS content sources", () => {
    expect(
      assertSafeContentSourceUrl(source.url).ok,
    ).toBe(true);
  });

  it("preserves independent research allowlists", () => {
    expect(() =>
      buildPinnedResearchOptions(
        new URL(source.url),
        "8.8.8.8",
        AbortSignal.timeout(1000),
      ),
    ).toThrow();
  });

  it("supports public pinned content sources", () => {
    expect(
      buildPinnedResearchOptions(
        new URL(source.url),
        "8.8.8.8",
        AbortSignal.timeout(1000),
        assertSafeContentSourceUrl,
      ),
    ).toMatchObject({
      hostname: "8.8.8.8",
      servername: "docs.python.org",
      port: 443,
      rejectUnauthorized: true,
    });
  });

  it("still rejects private pinned destinations", () => {
    expect(() =>
      buildPinnedResearchOptions(
        new URL(source.url),
        "127.0.0.1",
        AbortSignal.timeout(1000),
        assertSafeContentSourceUrl,
      ),
    ).toThrow();
  });
});

describe("Bounded content source fetching", () => {
  it("accepts legitimate HTML", async () => {
    const res = response(
      200,
      {
        "content-type": "text/html",
      },
      "<article>" +
      "Synthetic article content ".repeat(10) +
      "</article>",
    );

    const result =
      await fetchSourceExcerptWithTransport(
        source,
        vi.fn().mockResolvedValue(res),
      );

    expect(result.ok).toBe(true);
    expect(result.excerpt).not.toContain("<article>");
    expect(res.destroyed).toBe(true);
  });

  it("preserves valid text responses", async () => {
    const result =
      await fetchSourceExcerptWithTransport(
        source,
        vi.fn().mockResolvedValue(
          response(
            200,
            { "content-type": "text/plain" },
            "Synthetic text ".repeat(10),
          ),
        ),
      );

    expect(result.ok).toBe(true);
  });

  it("rejects invalid URLs before connecting", async () => {
    const transport = vi.fn();

    const result =
      await fetchSourceExcerptWithTransport(
        {
          ...source,
          url: "https://127.0.0.1/",
        },
        transport,
      );

    expect(result.ok).toBe(false);
    expect(transport).not.toHaveBeenCalled();
  });

  it("rejects cross-host redirects", async () => {
    const res = response(
      302,
      {
        location: "https://another.example.com/",
      },
    );

    const transport = vi.fn()
      .mockResolvedValue(res);

    const result =
      await fetchSourceExcerptWithTransport(
        source,
        transport,
      );

    expect(result.ok).toBe(false);
    expect(transport).toHaveBeenCalledTimes(1);
    expect(res.destroyed).toBe(true);
  });

  it("supports bounded same-host redirects", async () => {
    const transport = vi.fn()
      .mockResolvedValueOnce(
        response(302, {
          location: "/new-article",
        }),
      )
      .mockResolvedValueOnce(
        response(
          200,
          {
            "content-type": "text/html",
          },
          "Synthetic article ".repeat(10),
        ),
      );

    const result =
      await fetchSourceExcerptWithTransport(
        source,
        transport,
      );

    expect(result.ok).toBe(true);
    expect(transport).toHaveBeenCalledTimes(2);

    expect(
      new Set(
        transport.mock.calls.map(
          (call) => call[1],
        ),
      ).size,
    ).toBe(1);
  });

  it("rejects redirect loops", async () => {
    const transport = vi.fn()
      .mockResolvedValue(
        response(302, {
          location: "/article",
        }),
      );

    const result =
      await fetchSourceExcerptWithTransport(
        source,
        transport,
      );

    expect(result.ok).toBe(false);
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("limits redirect chains", async () => {
    let counter = 0;

    const transport = vi.fn(async () =>
      response(302, {
        location: `/redirect-${++counter}`,
      }),
    );

    const result =
      await fetchSourceExcerptWithTransport(
        source,
        transport,
      );

    expect(result.ok).toBe(false);
    expect(transport).toHaveBeenCalledTimes(4);
  });

  it("rejects oversized declared content", async () => {
    const res = response(200, {
      "content-type": "text/html",
      "content-length": "500001",
    });

    const result =
      await fetchSourceExcerptWithTransport(
        source,
        vi.fn().mockResolvedValue(res),
      );

    expect(result.ok).toBe(false);
    expect(res.destroyed).toBe(true);
  });

  it("rejects oversized streamed content", async () => {
    const res = response(
      200,
      {
        "content-type": "text/html",
      },
      "a".repeat(500001),
    );

    const result =
      await fetchSourceExcerptWithTransport(
        source,
        vi.fn().mockResolvedValue(res),
      );

    expect(result.ok).toBe(false);
    expect(res.destroyed).toBe(true);
  });

  it("rejects unsupported content encoding", async () => {
    const res = response(200, {
      "content-type": "text/html",
      "content-encoding": "gzip",
    });

    const result =
      await fetchSourceExcerptWithTransport(
        source,
        vi.fn().mockResolvedValue(res),
      );

    expect(result.ok).toBe(false);
    expect(res.destroyed).toBe(true);
  });

  it("rejects unsupported media types", async () => {
    const res = response(200, {
      "content-type": "application/octet-stream",
    });

    const result =
      await fetchSourceExcerptWithTransport(
        source,
        vi.fn().mockResolvedValue(res),
      );

    expect(result.ok).toBe(false);
    expect(res.destroyed).toBe(true);
  });

  it("handles transport errors safely", async () => {
    const result =
      await fetchSourceExcerptWithTransport(
        source,
        vi.fn().mockRejectedValue(
          new Error("synthetic network failure"),
        ),
      );

    expect(result.ok).toBe(false);
    expect(result.excerpt).toBe("");
  });

  it("limits excerpt length", async () => {
    const result =
      await fetchSourceExcerptWithTransport(
        source,
        vi.fn().mockResolvedValue(
          response(
            200,
            { "content-type": "text/plain" },
            "a".repeat(4000),
          ),
        ),
      );

    expect(result.ok).toBe(true);
    expect(result.excerpt.length).toBe(1800);
  });

  it("limits source concurrency to three", async () => {
    let active = 0;
    let peak = 0;

    const sources = Array.from(
      { length: 8 },
      (_, i) => ({
        ...source,
        key: String(i),
      }),
    );

    const result = await fetchSourcesBounded(
      sources,
      async (item) => {
        active++;
        peak = Math.max(peak, active);

        try {
          await new Promise<void>(
            (resolve) => setTimeout(resolve, 10),
          );

          return {
            ...item,
            excerpt: "synthetic",
            ok: true,
          };
        } finally {
          active--;
        }
      },
    );

    expect(peak).toBe(3);
    expect(result).toHaveLength(8);

    expect(result.map((item) => item.key))
      .toEqual(sources.map((item) => item.key));

    expect(active).toBe(0);
  });
});

describe("Internal content job token security", () => {
  it("accepts matching tokens", () => {
    expect(
      verifyInternalToken(
        "synthetic-token",
        "synthetic-token",
      ),
    ).toBe(true);
  });

  it.each([
    undefined,
    null,
    "",
    {},
    [],
    ["synthetic-token"],
    "wrong-token",
    "A".repeat(4097),
  ])("rejects invalid token %j", (provided) => {
    expect(
      verifyInternalToken(
        provided,
        "synthetic-token",
      ),
    ).toBe(false);
  });

  it("fails closed without configured secret", () => {
    expect(
      verifyInternalToken(
        "synthetic-token",
        undefined,
      ),
    ).toBe(false);
  });
});
