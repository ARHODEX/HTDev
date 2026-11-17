import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

/**
 * Authenticated encryption for VOD BFF credential cookies (AES-256-GCM).
 * Key material: SESSION_SECRET (required in production). Never log plaintext.
 */

export type VodCredentialEntry = {
  v: 1;
  userId: string;
  sessionId: string;
  /**
   * Nest-valid token for validate/revoke.
   * During ROTATION_PENDING this remains the OLD token until commit flips it.
   */
  sessionToken: string;
  courseId: string;
  lessonId: string;
  videoAssetId: string;
  accessMode: string;
  expiresAt: string;
  issuedAt: string;
  /** H1 two-phase renew */
  rotationState?: "ACTIVE" | "ROTATION_PENDING" | "ROTATION_COMMITTED";
  rotationId?: string;
  pendingSessionToken?: string;
  pendingExpiresAt?: string;
};

export type VodCredentialVault = {
  v: 1;
  userId: string;
  entries: Record<string, VodCredentialEntry>;
};

function deriveKey(): Buffer {
  // Prefer dedicated VOD BFF seal secret (Phase 10 / M1). Fall back to
  // purpose-prefixed SESSION_SECRET for Development compatibility only.
  const dedicated = process.env.VOD_BFF_CREDENTIAL_SECRET?.trim();
  const session = process.env.SESSION_SECRET?.trim();
  const secret = dedicated || session;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "VOD_BFF_CREDENTIAL_SECRET (or SESSION_SECRET) required for VOD credential sealing",
      );
    }
    // Dev-only fallback — mirrors SpotPlayer crypto local default pattern.
    return createHash("sha256")
      .update("local-dev-only-vod-bff-cred-v1")
      .digest();
  }
  const purpose = dedicated
    ? "vod-bff-cred-v1:dedicated"
    : "vod-bff-cred-v1";
  return createHash("sha256").update(`${purpose}:${secret}`).digest();
}

/** Seals vault JSON → `v1.<ivB64>.<tagB64>.<cipherB64>` (base64url). */
export function sealVodVault(vault: VodCredentialVault): string {
  const plaintext = Buffer.from(JSON.stringify(vault), "utf8");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(), iv);
  const enc = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    "v1",
    iv.toString("base64url"),
    tag.toString("base64url"),
    enc.toString("base64url"),
  ].join(".");
}

/** Returns null on tamper / malformed / decrypt failure (fail closed). */
export function unsealVodVault(payload: string): VodCredentialVault | null {
  try {
    const parts = payload.split(".");
    if (parts.length !== 4 || parts[0] !== "v1") return null;
    const [, ivB64, tagB64, dataB64] = parts;
    if (!ivB64 || !tagB64 || !dataB64) return null;
    const decipher = createDecipheriv(
      "aes-256-gcm",
      deriveKey(),
      Buffer.from(ivB64, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64url")),
      decipher.final(),
    ]);
    const parsed = JSON.parse(dec.toString("utf8")) as VodCredentialVault;
    if (parsed?.v !== 1 || typeof parsed.userId !== "string") return null;
    if (!parsed.entries || typeof parsed.entries !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function emptyVault(userId: string): VodCredentialVault {
  return { v: 1, userId, entries: {} };
}

/**
 * Scrub sessionToken before any browser-facing JSON.
 * Used on the request path for defense-in-depth when mapping Nest payloads.
 */
export function scrubSessionToken<T extends Record<string, unknown>>(
  value: T,
): Omit<T, "sessionToken"> {
  const { sessionToken: _omit, ...rest } = value;
  void _omit;
  return rest;
}

/** Redact known token-shaped fields from log-safe strings. */
export function redactVodSecrets(text: string): string {
  return text
    .replace(/vodsess_[A-Za-z0-9_-]+/g, "vodsess_[REDACTED]")
    .replace(/"sessionToken"\s*:\s*"[^"]*"/g, '"sessionToken":"[REDACTED]"');
}
