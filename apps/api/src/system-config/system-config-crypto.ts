import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * AES-256-GCM for SystemConfigEntry secrets.
 * Key: SYSTEM_CONFIG_ENCRYPTION_KEY (independent of SESSION_SECRET / VOD secrets).
 * Fail closed: never encrypt without a valid key; never return plaintext via accidental paths.
 */

const MIN_KEY_LENGTH = 32;

export function isSystemConfigEncryptionReady(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const raw = env.SYSTEM_CONFIG_ENCRYPTION_KEY?.trim() ?? "";
  return raw.length >= MIN_KEY_LENGTH;
}

function deriveKey(env: NodeJS.ProcessEnv = process.env): Buffer {
  const raw = env.SYSTEM_CONFIG_ENCRYPTION_KEY?.trim() ?? "";
  if (raw.length < MIN_KEY_LENGTH) {
    throw new Error(
      "SYSTEM_CONFIG_ENCRYPTION_KEY is missing or too short (≥32 chars required)",
    );
  }
  return createHash("sha256").update(raw).digest();
}

/** Encrypts plaintext → `iv:tag:ciphertext` (hex). Throws if key missing. */
export function encryptSystemSecret(
  plaintext: string,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(env), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

export function decryptSystemSecret(
  payload: string,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  try {
    const [ivHex, tagHex, dataHex] = payload.split(":");
    if (!ivHex || !tagHex || !dataHex) return null;
    const decipher = createDecipheriv(
      "aes-256-gcm",
      deriveKey(env),
      Buffer.from(ivHex, "hex"),
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return dec.toString("utf8");
  } catch {
    return null;
  }
}

export function maskSecret(secret: string | null | undefined): string | null {
  if (!secret) return null;
  const trimmed = secret.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 4) return "••••";
  return `••••••••${trimmed.slice(-4)}`;
}

export function last4(secret: string): string {
  const t = secret.trim();
  return t.length <= 4 ? t : t.slice(-4);
}
