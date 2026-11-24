import { createHash } from "node:crypto";

/** Deterministic JSON for hashing — jsonb round-trips reorder object keys. */
export function stableStringify(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(sortValue);
  const obj = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    const v = obj[key];
    if (v !== undefined) out[key] = sortValue(v);
  }
  return out;
}

export function contentVersionHash(payload: unknown): string {
  return createHash("sha256")
    .update(stableStringify(payload))
    .digest("hex")
    .slice(0, 32);
}
