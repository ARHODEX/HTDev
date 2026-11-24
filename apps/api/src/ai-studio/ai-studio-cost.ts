/**
 * Estimate USD cost from provider-reported micro-unit token prices when available.
 * xAI model objects expose prompt_text_token_price / completion_text_token_price
 * as integer micro-units per million-ish scale — we treat unknown as null.
 *
 * Always label results ESTIMATED in API responses — never claim Google Billing accuracy.
 */
export function estimateCostUsd(input: {
  promptTokens: number;
  completionTokens: number;
  /** Provider price units per 1M tokens when known (e.g. 12500 → $0.0125 / 1M if /1e6). */
  promptPricePerMillionUsd?: number | null;
  completionPricePerMillionUsd?: number | null;
}): number {
  const p = Math.max(0, input.promptTokens);
  const c = Math.max(0, input.completionTokens);
  const pp = input.promptPricePerMillionUsd ?? 0;
  const cp = input.completionPricePerMillionUsd ?? 0;
  if (pp <= 0 && cp <= 0) return 0;
  return (p / 1_000_000) * pp + (c / 1_000_000) * cp;
}

/** Convert xAI-style integer token prices (e.g. 12500) to USD per 1M tokens (÷ 1e6). */
export function xaiPriceUnitsToUsdPerMillion(units: number | undefined | null): number | null {
  if (units == null || !Number.isFinite(units) || units <= 0) return null;
  return units / 1_000_000;
}
