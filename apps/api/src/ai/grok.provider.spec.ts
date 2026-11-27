import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { GrokProvider, sanitizeProviderError } from "./grok.provider";
import { AiNotConfiguredError } from "./ai-provider";

describe("sanitizeProviderError", () => {
  it("redacts xai keys and bearer tokens", () => {
    const raw =
      "Bearer xai-TEST_REDACTION_FIXTURE_NOT_A_REAL_KEY_000 error boom";
    const out = sanitizeProviderError(raw);
    expect(out).not.toMatch(/xai-[A-Za-z0-9]/);
    expect(out).toContain("[redacted]");
  });
});

describe("GrokProvider", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(
        JSON.stringify({
          model: "grok-test",
          choices: [{ message: { content: '{"ok":true}' } }],
          usage: { prompt_tokens: 3, completion_tokens: 2 },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      )),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("throws when key missing", async () => {
    const p = new GrokProvider(
      async () => null,
      async () => "grok-4.20",
    );
    await expect(
      p.completeJson({ system: "s", user: "u" }),
    ).rejects.toBeInstanceOf(AiNotConfiguredError);
  });

  it("calls chat completions and parses JSON", async () => {
    const p = new GrokProvider(
      async () => "xai-test-key",
      async () => "grok-4.20",
      async () => "https://api.x.ai/v1",
    );
    const result = await p.completeJson({
      system: 'Return JSON {"ok":true}',
      user: "{}",
    });
    expect(result.parsed).toEqual({ ok: true });
    expect(result.model).toBe("grok-test");
    expect(result.usage?.promptTokens).toBe(3);
    expect(fetch).toHaveBeenCalledWith(
      "https://api.x.ai/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
      }),
    );
  });
});
