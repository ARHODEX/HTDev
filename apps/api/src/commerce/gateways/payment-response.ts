import {
  readProviderText,
} from "../../ai/provider-response";

export const PAYMENT_TIMEOUT_MS = 15_000;

export const PAYMENT_MAX_RESPONSE_BYTES =
  128 * 1024;

export async function readPaymentResponse(
  response: Response,
): Promise<Record<string, unknown>> {
  const text = await readProviderText(
    response,
    PAYMENT_MAX_RESPONSE_BYTES,
  );

  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(
      "INVALID_GATEWAY_JSON",
    );
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      "INVALID_GATEWAY_RESPONSE",
    );
  }

  return parsed as Record<string, unknown>;
}

export function isValidGatewayIdentifier(
  value: unknown,
): value is string {
  return (
    typeof value === "string" &&
    /^[A-Za-z0-9_-]{1,256}$/.test(value)
  );
}
