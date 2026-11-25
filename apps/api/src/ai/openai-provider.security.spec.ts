import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { OpenAiProvider } from "./openai.provider";

import {
  AiNotConfiguredError,
} from "./ai-provider";

const syntheticKey =
  "synthetic-provider-test-secret";

const input = {
  system: "Synthetic test",
  user: "Synthetic input",
};

function provider(key: string | null = syntheticKey) {
  return new OpenAiProvider(
    async () => key,
    async () => "synthetic-model",
  );
}

function validResponse() {
  return new Response(
    JSON.stringify({
      model: "synthetic-model",
      choices: [
        {
          message: {
            content: '{"ok":true}',
          },
        },
      ],
      usage: {
        prompt_tokens: 10,
        completion_tokens: 5,
      },
    }),
    {
      headers: {
        "content-type": "application/json",
      },
    },
  );
}

describe("OpenAI provider network security", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses only the fixed provider endpoint", async () => {
    const mock = vi.fn(
      async () => validResponse(),
    );

    vi.stubGlobal("fetch", mock);

    await provider().completeJson(input);

    expect(mock).toHaveBeenCalledWith(
      "https://api.openai.com/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it("applies a total request deadline", async () => {
    const timeout = vi.spyOn(
      AbortSignal,
      "timeout",
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => validResponse()),
    );

    await provider().completeJson(input);

    expect(timeout)
      .toHaveBeenCalledWith(60_000);
  });

  it("does not send requests without credentials", async () => {
    const mock = vi.fn();

    vi.stubGlobal("fetch", mock);

    await expect(
      provider(null).completeJson(input),
    ).rejects.toBeInstanceOf(
      AiNotConfiguredError,
    );

    expect(mock).not.toHaveBeenCalled();
  });

  it("preserves completion parsing and usage", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => validResponse()),
    );

    const result =
      await provider().completeJson(input);

    expect(result.parsed)
      .toEqual({ ok: true });

    expect(result.usage)
      .toMatchObject({
        promptTokens: 10,
        completionTokens: 5,
      });
  });

  it("does not expose secrets from provider errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          `Provider error: ${syntheticKey}`,
          { status: 401 },
        ),
      ),
    );

    const result = await provider()
      .completeJson(input)
      .catch((error: Error) => error);

    expect(result).toBeInstanceOf(Error);

    expect(String(result))
      .not.toContain(syntheticKey);

    expect(String(result))
      .toContain("HTTP 401");
  });

  it("disposes provider error response bodies", async () => {
    const cancel = vi.fn();

    const stream =
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            new Uint8Array(32),
          );
        },
        cancel,
      });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(stream, {
          status: 503,
        }),
      ),
    );

    await expect(
      provider().completeJson(input),
    ).rejects.toThrow("HTTP 503");

    expect(cancel)
      .toHaveBeenCalledTimes(1);
  });

  it("rejects non-JSON success responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          "<html>Unexpected proxy page</html>",
          {
            headers: {
              "content-type": "text/html",
            },
          },
        ),
      ),
    );

    await expect(
      provider().completeJson(input),
    ).rejects.toThrow(
      "INVALID_PROVIDER_CONTENT_TYPE",
    );
  });

  it("rejects oversized declared responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response("{}", {
          headers: {
            "content-type": "application/json",
            "content-length": "2097153",
          },
        }),
      ),
    );

    await expect(
      provider().completeJson(input),
    ).rejects.toThrow(
      "PROVIDER_RESPONSE_TOO_LARGE",
    );
  });

  it("rejects oversized streamed responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          new Uint8Array(2097153),
          {
            headers: {
              "content-type":
                "application/json",
            },
          },
        ),
      ),
    );

    await expect(
      provider().completeJson(input),
    ).rejects.toThrow(
      "PROVIDER_RESPONSE_TOO_LARGE",
    );
  });

  it("rejects malformed JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response("{invalid", {
          headers: {
            "content-type": "application/json",
          },
        }),
      ),
    );

    await expect(
      provider().completeJson(input),
    ).rejects.toThrow();
  });

  it("does not retry failed network requests", async () => {
    const mock = vi.fn().mockRejectedValue(
      new Error("Synthetic network failure"),
    );

    vi.stubGlobal("fetch", mock);

    await expect(
      provider().completeJson(input),
    ).rejects.toThrow();

    expect(mock).toHaveBeenCalledTimes(1);
  });
});
