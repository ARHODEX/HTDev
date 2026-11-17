const SECRET_KEY =
  /token|password|secret|key|authorization|cookie|credential|wrapped|kek|aes|masterObject|objectKey|ipAddress|rawIp/i;

const PATH_KEY = /masterPath|storagePath|absolutePath|filesystem/i;

/**
 * Strip secrets, raw tokens, AES material, and absolute storage paths from ops metadata.
 */
export function redactOpsMeta(
  input: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!input) return null;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (SECRET_KEY.test(key) || PATH_KEY.test(key)) continue;
    if (typeof value === "string") {
      if (value.length > 240) {
        out[key] = `${value.slice(0, 240)}…`;
        continue;
      }
      // Drop obvious bearer/session blobs
      if (/^[A-Za-z0-9_-]{40,}$/.test(value)) {
        out[key] = "[redacted]";
        continue;
      }
      if (value.includes("/var/") || value.includes("VIDEO_MASTER")) continue;
      out[key] = value;
      continue;
    }
    if (typeof value === "number" || typeof value === "boolean" || value == null) {
      out[key] = value;
      continue;
    }
    if (Array.isArray(value)) {
      out[key] = value.slice(0, 20).map((item) =>
        typeof item === "object" && item
          ? redactOpsMeta(item as Record<string, unknown>)
          : item,
      );
      continue;
    }
    if (typeof value === "object") {
      out[key] = redactOpsMeta(value as Record<string, unknown>);
    }
  }
  return out;
}

export function safeOpsMessage(message: string | null | undefined): string | null {
  if (!message) return null;
  return message
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/[A-Fa-f0-9]{64}/g, "[hash]")
    .slice(0, 280);
}
