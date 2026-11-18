const SECRET_KEY =
  /password|otp|secret|token|api[_-]?key|authorization|cookie|credential|session|pepper|private[_-]?key|refresh[_-]?token|access[_-]?token|card[_-]?number|cvv|iban/i;

/**
 * Strip secrets from ActivityLog metadata before OWNER list responses.
 * Prefer meaningful audit summaries over secret payloads.
 */
export function redactAuditMetadata(
  input: unknown,
): Record<string, unknown> | null {
  if (input == null) return null;
  if (typeof input !== "object" || Array.isArray(input)) {
    return { value: "[unsupported]" };
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (SECRET_KEY.test(key)) {
      out[key] = "[redacted]";
      continue;
    }
    if (typeof value === "string") {
      if (/^[A-Za-z0-9_-]{40,}$/.test(value)) {
        out[key] = "[redacted]";
        continue;
      }
      if (/Bearer\s+\S+/i.test(value)) {
        out[key] = value.replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
        continue;
      }
      out[key] = value.length > 280 ? `${value.slice(0, 280)}…` : value;
      continue;
    }
    if (
      typeof value === "number" ||
      typeof value === "boolean" ||
      value == null
    ) {
      out[key] = value;
      continue;
    }
    if (Array.isArray(value)) {
      out[key] = value.slice(0, 20).map((item) =>
        typeof item === "object" && item
          ? redactAuditMetadata(item)
          : typeof item === "string" && /^[A-Za-z0-9_-]{40,}$/.test(item)
            ? "[redacted]"
            : item,
      );
      continue;
    }
    if (typeof value === "object") {
      out[key] = redactAuditMetadata(value);
    }
  }
  return out;
}
