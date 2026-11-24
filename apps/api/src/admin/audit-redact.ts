const SECRET_KEY =
  /password|otp|secret|token|api[_-]?key|authorization|cookie|credential|session|pepper|private[_-]?key|license[_-]?(?:key|url)|refresh[_-]?token|access[_-]?token|card[_-]?number|cvv|iban/i;

function redactValue(value: unknown, depth: number): unknown {
  if (depth > 8) return "[truncated]";
  if (typeof value === "string") {
    if (/^[A-Za-z0-9_-]{40,}$/.test(value)) return "[redacted]";
    const safe = value.replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
    return safe.length > 280 ? `${safe.slice(0, 280)}…` : safe;
  }
  if (typeof value === "number" || typeof value === "boolean" || value == null) return value;
  if (Array.isArray(value)) {
    // Apply the same string rules recursively, including nested arrays.
    return value.slice(0, 100).map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value).slice(0, 100)) {
      out[key] = SECRET_KEY.test(key) ? "[redacted]" : redactValue(child, depth + 1);
    }
    return out;
  }
  return "[unsupported]";
}

/** Strip credentials recursively before persisting or returning audit metadata. */
export function redactAuditMetadata(input: unknown): Record<string, unknown> | null {
  if (input == null) return null;
  if (typeof input !== "object" || Array.isArray(input)) return { value: "[unsupported]" };
  return redactValue(input, 0) as Record<string, unknown>;
}
