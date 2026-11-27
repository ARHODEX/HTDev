const CALLBACK_FIELDS = new Set([
  "Authority",
  "authority",
  "transid",
  "TransId",
  "Status",
  "status",
  "orderId",
  "web",
  "tracking_number",
  "trackingNumber",
  "cardnumber",
  "card_number",
  "bank",
]);

export function normalizePaymentCallback(
  input: unknown,
): Record<string, string> {
  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input)
  ) {
    throw new Error("INVALID_CALLBACK");
  }

  const entries = Object.entries(input);

  if (entries.length > 32) {
    throw new Error("TOO_MANY_CALLBACK_FIELDS");
  }

  const result: Record<string, string> = {};

  for (const [key, value] of entries) {
    if (!CALLBACK_FIELDS.has(key)) {
      continue;
    }

    if (
      typeof value !== "string" ||
      value.length > 2048 ||
      // eslint-disable-next-line no-control-regex -- reject ASCII control characters at this boundary
      /[\u0000-\u001f\u007f]/.test(value)
    ) {
      throw new Error("INVALID_CALLBACK_FIELD");
    }

    result[key] = value;
  }

  for (const aliases of [
    ["Authority", "authority", "transid", "TransId"],
    ["Status", "status"],
    ["tracking_number", "trackingNumber"],
    ["cardnumber", "card_number"],
  ]) {
    const values = aliases
      .map((key) => result[key])
      .filter((value) => value !== undefined);

    if (new Set(values).size > 1) {
      throw new Error("CONFLICTING_CALLBACK_FIELDS");
    }
  }

  const authority =
    result.Authority ??
    result.authority ??
    result.transid ??
    result.TransId;

  if (
    !authority ||
    !/^[A-Za-z0-9_-]{1,256}$/.test(authority)
  ) {
    throw new Error("INVALID_CALLBACK_AUTHORITY");
  }

  if (
    result.orderId !== undefined &&
    !/^[A-Za-z0-9_-]{1,128}$/.test(result.orderId)
  ) {
    throw new Error("INVALID_CALLBACK_ORDER_ID");
  }

  return result;
}

export function mergePaymentCallback(
  query: Record<string, unknown>,
  body: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...query };

  for (const [key, value] of Object.entries(body)) {
    if (
      CALLBACK_FIELDS.has(key) &&
      Object.prototype.hasOwnProperty.call(
        result,
        key,
      ) &&
      result[key] !== value
    ) {
      throw new Error("CONFLICTING_CALLBACK_INPUT");
    }

    result[key] = value;
  }

  return result;
}
