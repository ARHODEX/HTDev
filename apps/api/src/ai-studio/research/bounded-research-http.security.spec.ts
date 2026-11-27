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
  boundedResearchHttp,
} from "./bounded-research-http";

function incoming(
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

describe("Shared bounded research HTTP transport", () => {
  it("accepts an allowed first-party response", async () => {
    const response = incoming(
      200,
      {
        "content-type": "text/html",
        "content-length": "5",
      },
      "hello",
    );

    const transport = vi.fn()
      .mockResolvedValue(response);

    const result = await boundedResearchHttp(
      "https://dxcode.ir/",
      {
        firstPartyOnly: true,
      },
      transport,
    );

    expect(result.ok).toBe(true);
    expect(result.status).toBe(200);

    expect(
      result.headers.get("content-type"),
    ).toBe("text/html");

    expect(await result.text()).toBe("hello");

    expect(response.destroyed).toBe(true);
  });

  it("preserves allowlisted competitor access", async () => {
    const transport = vi.fn().mockResolvedValue(
      incoming(
        200,
        {},
        "<html>synthetic competitor</html>",
      ),
    );

    const result = await boundedResearchHttp(
      "https://mongard.ir/",
      {},
      transport,
    );

    expect(result.ok).toBe(true);
  });

  it.each([
    "http://dxcode.ir/",
    "https://dxcode.ir:8443/",
    "https://user:password@dxcode.ir/",
    "https://127.0.0.1/",
    "https://example.invalid/",
  ])("rejects invalid URL %s before transport", async (url) => {
    const transport = vi.fn();

    await expect(
      boundedResearchHttp(
        url,
        {},
        transport,
      ),
    ).rejects.toThrow();

    expect(transport).not.toHaveBeenCalled();
  });

  it("restricts first-party audits to DXCode", async () => {
    const transport = vi.fn();

    await expect(
      boundedResearchHttp(
        "https://mongard.ir/",
        {
          firstPartyOnly: true,
        },
        transport,
      ),
    ).rejects.toThrow("FIRST_PARTY_HOST_REQUIRED");

    expect(transport).not.toHaveBeenCalled();
  });

  it("never follows redirects automatically", async () => {
    const response = incoming(
      302,
      {
        location: "https://example.invalid/",
      },
    );

    const transport = vi.fn()
      .mockResolvedValue(response);

    const result = await boundedResearchHttp(
      "https://dxcode.ir/",
      {},
      transport,
    );

    expect(result.ok).toBe(false);
    expect(result.status).toBe(302);

    expect(
      result.headers.get("location"),
    ).toBe("https://example.invalid/");

    expect(transport).toHaveBeenCalledTimes(1);
    expect(response.destroyed).toBe(true);
  });

  it("rejects excessive declared response size", async () => {
    const response = incoming(
      200,
      {
        "content-length": "501",
      },
    );

    await expect(
      boundedResearchHttp(
        "https://dxcode.ir/",
        {
          maxBytes: 500,
        },
        vi.fn().mockResolvedValue(response),
      ),
    ).rejects.toThrow("RESPONSE_TOO_LARGE");

    expect(response.destroyed).toBe(true);
  });

  it("rejects excessive streamed response size", async () => {
    const response = incoming(
      200,
      {},
      "a".repeat(501),
    );

    await expect(
      boundedResearchHttp(
        "https://dxcode.ir/",
        {
          maxBytes: 500,
        },
        vi.fn().mockResolvedValue(response),
      ),
    ).rejects.toThrow("RESPONSE_TOO_LARGE");

    expect(response.destroyed).toBe(true);
  });

  it("rejects malformed content length", async () => {
    const response = incoming(
      200,
      {
        "content-length": "invalid",
      },
    );

    await expect(
      boundedResearchHttp(
        "https://dxcode.ir/",
        {},
        vi.fn().mockResolvedValue(response),
      ),
    ).rejects.toThrow("RESPONSE_TOO_LARGE");

    expect(response.destroyed).toBe(true);
  });

  it("rejects compressed responses", async () => {
    const response = incoming(
      200,
      {
        "content-encoding": "gzip",
      },
    );

    await expect(
      boundedResearchHttp(
        "https://dxcode.ir/",
        {},
        vi.fn().mockResolvedValue(response),
      ),
    ).rejects.toThrow("UNSUPPORTED_CONTENT_ENCODING");

    expect(response.destroyed).toBe(true);
  });

  it("disposes non-success response bodies", async () => {
    const response = incoming(
      503,
      {},
      "synthetic error",
    );

    const result = await boundedResearchHttp(
      "https://dxcode.ir/",
      {},
      vi.fn().mockResolvedValue(response),
    );

    expect(result.ok).toBe(false);
    expect(result.status).toBe(503);
    expect(await result.text()).toBe("");
    expect(response.destroyed).toBe(true);
  });

  it("supports status-only audits without reading the body", async () => {
    const response = incoming(
      200,
      {
        "content-length": "9000000",
      },
    );

    const result = await boundedResearchHttp(
      "https://dxcode.ir/sitemap.xml",
      {
        firstPartyOnly: true,
        readBody: false,
      },
      vi.fn().mockResolvedValue(response),
    );

    expect(result.ok).toBe(true);
    expect(await result.text()).toBe("");
    expect(response.destroyed).toBe(true);
  });

  it.each([
    0,
    -1,
    500001,
    Number.NaN,
  ])("rejects invalid body limit %s", async (maxBytes) => {
    const transport = vi.fn();

    await expect(
      boundedResearchHttp(
        "https://dxcode.ir/",
        {
          maxBytes,
        },
        transport,
      ),
    ).rejects.toThrow("INVALID_RESPONSE_LIMIT");

    expect(transport).not.toHaveBeenCalled();
  });

  it.each([
    0,
    -1,
    10001,
    Number.NaN,
  ])("rejects invalid timeout %s", async (timeoutMs) => {
    const transport = vi.fn();

    await expect(
      boundedResearchHttp(
        "https://dxcode.ir/",
        {
          timeoutMs,
        },
        transport,
      ),
    ).rejects.toThrow("INVALID_TIMEOUT");

    expect(transport).not.toHaveBeenCalled();
  });
});
