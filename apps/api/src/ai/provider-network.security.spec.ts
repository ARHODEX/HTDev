import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  validateXaiBaseUrl,
} from "./provider-url-policy";

import {
  readProviderText,
  readProviderJson,
} from "./provider-response";

import {
  GrokProvider,
} from "./grok.provider";

describe("AI provider destination policy", () => {
  it.each([
    "https://api.x.ai/v1",
    "https://api.x.ai/v1/",
  ])("accepts official endpoint %s", (url) => {
    expect(
      validateXaiBaseUrl(url),
    ).toBe("https://api.x.ai/v1");
  });

  it.each([
    null,
    undefined,
    {},
    "",
    "http://api.x.ai/v1",
    "https://api.x.ai:8443/v1",
    "https://example.com/v1",
    "https://api.x.ai.example.com/v1",
    "https://api.x.ai@other.example/v1",
    "https://user:password@api.x.ai/v1",
    "https://127.0.0.1/v1",
    "https://api.x.ai/v1?key=test",
    "https://api.x.ai/v1#fragment",
    "https://api.x.ai/v2",
  ])("rejects unauthorized endpoint %#", (url) => {
    expect(() =>
      validateXaiBaseUrl(url),
    ).toThrow();
  });
});

describe("Bounded AI provider responses", () => {
  it("accepts valid JSON", async () => {
    const response = new Response(
      '{"ok":true}',
      {
        headers: {
          "content-type": "application/json",
        },
      },
    );

    await expect(
      readProviderJson(response),
    ).resolves.toEqual({ ok: true });
  });

  it("accepts valid bounded text", async () => {
    await expect(
      readProviderText(
        new Response("synthetic"),
        100,
      ),
    ).resolves.toBe("synthetic");
  });

  it("rejects oversized declared responses", async () => {
    const response = new Response("test", {
      headers: {
        "content-length": "101",
      },
    });

    await expect(
      readProviderText(response, 100),
    ).rejects.toThrow(
      "PROVIDER_RESPONSE_TOO_LARGE",
    );
  });

  it("rejects oversized streamed responses", async () => {
    const response = new Response(
      "A".repeat(101),
    );

    await expect(
      readProviderText(response, 100),
    ).rejects.toThrow(
      "PROVIDER_RESPONSE_TOO_LARGE",
    );
  });

  it("cancels oversized active streams", async () => {
    const cancel = vi.fn();

    const stream =
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            new Uint8Array(101),
          );
        },
        cancel,
      });

    await expect(
      readProviderText(
        new Response(stream),
        100,
      ),
    ).rejects.toThrow(
      "PROVIDER_RESPONSE_TOO_LARGE",
    );

    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("rejects HTML disguised as provider success", async () => {
    const response = new Response(
      "<html>Proxy error</html>",
      {
        headers: {
          "content-type": "text/html",
        },
      },
    );

    await expect(
      readProviderJson(response),
    ).rejects.toThrow(
      "INVALID_PROVIDER_CONTENT_TYPE",
    );
  });

  it("rejects malformed JSON", async () => {
    const response = new Response(
      "{invalid",
      {
        headers: {
          "content-type": "application/json",
        },
      },
    );

    await expect(
      readProviderJson(response),
    ).rejects.toThrow();
  });

  it("rejects invalid UTF-8", async () => {
    const response = new Response(
      new Uint8Array([0xff, 0xfe]),
    );

    await expect(
      readProviderText(response, 100),
    ).rejects.toThrow();
  });
});

describe("Grok credential destination protection", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function provider(base: string) {
    return new GrokProvider(
      async () => "synthetic-test-key",
      async () => "grok-test",
      async () => base,
    );
  }

  it("never sends completion credentials to custom destinations", async () => {
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      provider(
        "https://example.com/v1",
      ).completeJson({
        system: "synthetic",
        user: "synthetic",
      }),
    ).rejects.toThrow();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never sends model-list credentials to custom destinations", async () => {
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      provider(
        "https://example.com/v1",
      ).listModels(),
    ).rejects.toThrow();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("disables automatic redirects for completion requests", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [{
            message: {
              content: '{"ok":true}',
            },
          }],
        }),
        {
          headers: {
            "content-type": "application/json",
          },
        },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);

    await provider(
      "https://api.x.ai/v1",
    ).completeJson({
      system: "synthetic",
      user: "synthetic",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.x.ai/v1/chat/completions",
      expect.objectContaining({
        redirect: "error",
        method: "POST",
      }),
    );
  });

  it("disables automatic redirects for model-list requests", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        '{"data":[{"id":"synthetic-model"}]}',
        {
          headers: {
            "content-type": "application/json",
          },
        },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);

    await provider(
      "https://api.x.ai/v1",
    ).listModels();

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.x.ai/v1/models",
      expect.objectContaining({
        redirect: "error",
      }),
    );
  });
});
