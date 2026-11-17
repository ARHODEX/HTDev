import { createHmac, createHash, randomBytes } from "node:crypto";

const TOKEN_PREFIX = "vodsess_";
const ROTATION_PREFIX = "vodrot_";

export function generatePlaybackSessionToken(): string {
  return `${TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`;
}

export function generatePlaybackRotationId(): string {
  return `${ROTATION_PREFIX}${randomBytes(18).toString("base64url")}`;
}

export function looksLikePlaybackRotationId(id: string): boolean {
  return (
    typeof id === "string" &&
    id.startsWith(ROTATION_PREFIX) &&
    id.length >= ROTATION_PREFIX.length + 16
  );
}

export function hashPlaybackSessionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Privacy-conscious IP fingerprint: keyed HMAC-SHA256.
 *
 * Secret: VOD_SESSION_IP_HMAC_SECRET (preferred). Dev fallback only when
 * NODE_ENV !== production. Rotating the secret invalidates prior ipHash
 * values (cannot correlate old fingerprints) — intentional.
 *
 * Never stores raw IP.
 */
export function hashIpForSession(ip: string | null | undefined): string | null {
  const trimmed = ip?.trim();
  if (!trimmed) return null;
  const secret = resolveIpHmacSecret();
  return createHmac("sha256", secret)
    .update(`vod-ip-v1:${trimmed}`, "utf8")
    .digest("hex");
}

function resolveIpHmacSecret(): string {
  const dedicated = process.env.VOD_SESSION_IP_HMAC_SECRET?.trim();
  if (dedicated) return dedicated;
  if (process.env.NODE_ENV === "production") {
    throw new Error("VOD_SESSION_IP_HMAC_SECRET_REQUIRED");
  }
  return (
    process.env.SESSION_SECRET?.trim() ||
    "local-dev-only-vod-session-ip-hmac"
  );
}

export function looksLikePlaybackSessionToken(token: string): boolean {
  return (
    typeof token === "string" &&
    token.startsWith(TOKEN_PREFIX) &&
    token.length >= TOKEN_PREFIX.length + 20
  );
}
