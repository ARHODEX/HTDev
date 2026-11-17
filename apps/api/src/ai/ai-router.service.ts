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
import { OpenAiProvider } from "./openai.provider";

@Injectable()
export class AiRouterService {
  private readonly openai: OpenAiProvider;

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
  }

  /** Active provider — OpenAI for v1; Anthropic slot reserved. */
  activeProvider(): AiProvider {
    return this.openai;
  }

  async completeJson(
    input: AiJsonCompletionInput,
  ): Promise<AiJsonCompletionResult> {
    const key = await this.integrations.resolveOpenAiKey();
    if (!key) throw new AiNotConfiguredError();
    return this.activeProvider().completeJson(input);
  }

  async isConfigured(): Promise<boolean> {
    return Boolean(await this.integrations.resolveOpenAiKey());
  }
}
