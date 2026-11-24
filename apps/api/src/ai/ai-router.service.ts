import { Injectable } from "@nestjs/common";
import { IntegrationsService } from "../integrations/integrations.service";
import { PrismaService } from "../prisma/prisma.service";
import { resolveHybridString } from "../system-config/resolve-hybrid-config";
import {
  AiNotConfiguredError,
  type AiJsonCompletionInput,
  type AiJsonCompletionResult,
  type AiProvider,
} from "./ai-provider";
import { GrokProvider } from "./grok.provider";
import { OpenAiProvider } from "./openai.provider";

export type AiRouterProviderId = "xai" | "openai";

@Injectable()
export class AiRouterService {
  private readonly openai: OpenAiProvider;
  private readonly grok: GrokProvider;

  constructor(
    private readonly integrations: IntegrationsService,
    private readonly prisma: PrismaService,
  ) {
    this.openai = new OpenAiProvider(
      () => this.integrations.resolveOpenAiKey(),
      async () => {
        const resolved = await resolveHybridString(this.prisma, {
          key: "ai.openai.model",
          envKey: "OPENAI_MODEL",
          defaultValue: "gpt-4o-mini",
        });
        return resolved.value || "gpt-4o-mini";
      },
    );
    this.grok = new GrokProvider(
      () => this.integrations.resolveXaiKey(),
      async () => {
        const fromCred = await this.integrations.resolveXaiDefaultModel();
        if (fromCred) return fromCred;
        const resolved = await resolveHybridString(this.prisma, {
          key: "ai.xai.model",
          envKey: "XAI_MODEL",
          defaultValue: "grok-4.20",
        });
        return resolved.value || "grok-4.20";
      },
      async () => {
        const resolved = await resolveHybridString(this.prisma, {
          key: "ai.xai.base_url",
          envKey: "XAI_BASE_URL",
          defaultValue: "https://api.x.ai/v1",
        });
        return resolved.value || "https://api.x.ai/v1";
      },
    );
  }

  /**
   * Default provider for AI Studio: prefer xAI when configured, else OpenAI.
   * Legacy content-automation / SEO callers use `completeJson` which follows the same preference
   * when `AI_STUDIO_V1` is on; otherwise OpenAI-first for backward compatibility.
   */
  async resolveDefaultProviderId(): Promise<AiRouterProviderId | null> {
    if (await this.integrations.resolveXaiKey()) return "xai";
    if (await this.integrations.resolveOpenAiKey()) return "openai";
    return null;
  }

  activeProvider(id?: AiRouterProviderId | null): AiProvider {
    if (id === "openai") return this.openai;
    if (id === "xai") return this.grok;
    // Sync fallback — prefer grok instance; callers should use resolveDefaultProviderId.
    return this.grok;
  }

  grokProvider(): GrokProvider {
    return this.grok;
  }

  async completeJson(
    input: AiJsonCompletionInput,
    opts?: { provider?: AiRouterProviderId },
  ): Promise<AiJsonCompletionResult> {
    const preferred =
      opts?.provider ??
      (isAiStudioV1Enabled()
        ? await this.resolveDefaultProviderId()
        : (await this.integrations.resolveOpenAiKey())
          ? "openai"
          : await this.resolveDefaultProviderId());

    if (!preferred) throw new AiNotConfiguredError();

    if (preferred === "xai") {
      const key = await this.integrations.resolveXaiKey();
      if (!key) throw new AiNotConfiguredError("کلید xAI / Grok پیکربندی نشده است.");
      return this.grok.completeJson(input);
    }

    const key = await this.integrations.resolveOpenAiKey();
    if (!key) throw new AiNotConfiguredError();
    return this.openai.completeJson(input);
  }

  async isConfigured(): Promise<boolean> {
    return Boolean(await this.resolveDefaultProviderId());
  }

  async isXaiConfigured(): Promise<boolean> {
    return Boolean(await this.integrations.resolveXaiKey());
  }
}

export function isAiStudioV1Enabled(): boolean {
  return (
    process.env.AI_STUDIO_V1 === "true" || process.env.AI_STUDIO_V1 === "1"
  );
}
