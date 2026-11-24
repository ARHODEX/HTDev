export const AI_STUDIO_QUEUE = "zharfa-ai-studio";

export type AiStudioTaskKey =
  | "research"
  | "seo"
  | "planning"
  | "article"
  | "course"
  | "review"
  | "qa";

export type AiStudioSettingsView = {
  featureEnabled: boolean;
  defaultProvider: "xai" | "openai" | null;
  defaultModel: string | null;
  taskModels: Partial<Record<AiStudioTaskKey, string>>;
  dailyBudgetUsd: number | null;
  monthlyBudgetUsd: number | null;
  perJobBudgetUsd: number | null;
};

export type AiStudioStatusView = {
  featureEnabled: boolean;
  provider: {
    id: "xai" | "openai" | null;
    configured: boolean;
    secretMasked: string | null;
    lastTestedAt: string | null;
    lastError: string | null;
    credentialsStatus: string;
  };
  defaultModel: string | null;
  usage: {
    monthPromptTokens: number;
    monthCompletionTokens: number;
    monthEstimatedCostUsd: number;
    dayEstimatedCostUsd: number;
    costProvenance: "ESTIMATED";
  };
  jobs: {
    active: number;
    waitingApproval: number;
    failedRecent: number;
  };
  content: {
    articlesDraftLinked: number;
    coursesDraftLinked: number;
  };
};
