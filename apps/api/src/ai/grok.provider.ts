import { validateXaiBaseUrl } from "./provider-url-policy";
import {
  readProviderText,
  readProviderJson,
  MAX_PROVIDER_ERROR_BYTES,
} from "./provider-response";

import {
  AiNotConfiguredError,
  type AiJsonCompletionInput,
  type AiJsonCompletionResult,
  type AiProvider,
} from "./ai-provider";

const DEFAULT_XAI_BASE = "https://api.x.ai/v1";

export type GrokModelInfo = {
  id: string;
  ownedBy?: string;
  contextLength?: number;
  /** Provider-reported microdollar-style prices when present; treat as estimate. */
  promptTextTokenPrice?: number;
  completionTextTokenPrice?: number;
};

/**
 * xAI Grok — OpenAI-compatible Chat Completions.
 * Never log API keys. Errors are truncated and redacted by callers.
 */
export class GrokProvider implements AiProvider {
  readonly id = "xai";

  constructor(
    private readonly getApiKey: () => Promise<string | null>,
    private readonly getModel: () => Promise<string>,
    private readonly getBaseUrl: () => Promise<string> = async () =>
      process.env.XAI_BASE_URL?.trim() || DEFAULT_XAI_BASE,
  ) {}

  async completeJson(
    input: AiJsonCompletionInput,
  ): Promise<AiJsonCompletionResult> {
    const key = await this.getApiKey();
    if (!key) throw new AiNotConfiguredError("کلید xAI / Grok پیکربندی نشده است.");
    const model = (await this.getModel()).trim();
    if (!model) throw new AiNotConfiguredError("مدل پیش‌فرض Grok تنظیم نشده است.");
    const base = validateXaiBaseUrl(
      await this.getBaseUrl(),
    );

    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      redirect: "error",
      signal: AbortSignal.timeout(60_000),
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: input.maxTokens ?? 1200,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: input.system },
          { role: "user", content: input.user },
        ],
      }),
    });

    if (!res.ok) {
      const text = await readProviderText(
        res,
        MAX_PROVIDER_ERROR_BYTES,
      ).catch(() => "");
      throw new Error(
        `xAI error ${res.status}: ${sanitizeProviderError(text) || res.statusText}`,
      );
    }

    const data = (await readProviderJson(res)) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const raw = data.choices?.[0]?.message?.content?.trim() ?? "{}";
    let parsed: unknown = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = { raw };
    }
    return {
      raw,
      parsed,
      model: data.model ?? model,
      usage: {
        promptTokens: data.usage?.prompt_tokens,
        completionTokens: data.usage?.completion_tokens,
      },
    };
  }

  async listModels(): Promise<GrokModelInfo[]> {
    const key = await this.getApiKey();
    if (!key) throw new AiNotConfiguredError("کلید xAI / Grok پیکربندی نشده است.");
    const base = validateXaiBaseUrl(
      await this.getBaseUrl(),
    );
    const res = await fetch(`${base}/models`, {
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
      },
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      const text = await readProviderText(
        res,
        MAX_PROVIDER_ERROR_BYTES,
      ).catch(() => "");
      throw new Error(
        `xAI models error ${res.status}: ${sanitizeProviderError(text) || res.statusText}`,
      );
    }
    const body = (await readProviderJson(res)) as {
      data?: Array<{
        id?: string;
        owned_by?: string;
        context_length?: number;
        prompt_text_token_price?: number;
        completion_text_token_price?: number;
      }>;
    };
    return (body.data ?? [])
      .filter((m) => typeof m.id === "string" && m.id.length > 0)
      .map((m) => ({
        id: m.id!,
        ownedBy: m.owned_by,
        contextLength: m.context_length,
        promptTextTokenPrice: m.prompt_text_token_price,
        completionTextTokenPrice: m.completion_text_token_price,
      }));
  }
}

/** Strip anything that looks like a bearer token from provider error bodies. */
export function sanitizeProviderError(text: string): string {
  return text
    .replace(/xai-[A-Za-z0-9_-]{10,}/g, "[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .slice(0, 240);
}
