import {
  createCipheriv,
  createDecipheriv,
  createHash,
} from "node:crypto";

/**
 * API-side content-key unwrap for secure delivery (Phase 7).
 * Mirrors worker wrap format — never returns wrappedKey to clients.
 *
 * Prefer reading raw 16-byte keys from VIDEO_KEY_ROOT via ObjectStorage;
 * unwrap is fallback when the key object is missing (ops recovery).
 */

function wrapKek(): Buffer {
  const secret =
    process.env.VOD_CONTENT_KEY_SECRET?.trim() ||
    (process.env.NODE_ENV === "production"
      ? ""
      : process.env.SESSION_SECRET?.trim() ||
        "local-dev-only-vod-content-key");
  if (!secret) {
    throw new Error("VOD_CONTENT_KEY_SECRET_REQUIRED");
  }
  return createHash("sha256").update(secret).digest();
}

export function unwrapContentKeyBytes(wrapped: string): Buffer | null {
  try {
    const [ivHex, tagHex, dataHex] = wrapped.split(":");
    if (!ivHex || !tagHex || !dataHex) return null;
    const decipher = createDecipheriv(
      "aes-256-gcm",
      wrapKek(),
      Buffer.from(ivHex, "hex"),
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const json = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]).toString("utf8");
    const parsed = JSON.parse(json) as { k?: string; iv?: string };
    if (!parsed.k) return null;
    const key = Buffer.from(parsed.k, "hex");
    if (key.length !== 16) return null;
    return key;
  } catch {
    return null;
  }
}

/** Test helper: wrap plaintext key+iv the same way as the worker. */
export function wrapContentKeyBytesForTest(input: {
  key: Buffer;
  iv: Buffer;
}): string {
  const payload = JSON.stringify({
    k: input.key.toString("hex"),
    iv: input.iv.toString("hex"),
    alg: "HLS-AES-128",
  });
  const iv = Buffer.alloc(12, 7);
  const cipher = createCipheriv("aes-256-gcm", wrapKek(), iv);
  const enc = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

export function buildKeyObjectKey(input: {
  assetId: string;
  version: number;
  keyId: string;
}): string {
  const assetId = input.assetId.replace(/[^a-zA-Z0-9_-]/g, "");
  const keyId = input.keyId.replace(/[^a-f0-9]/gi, "").toLowerCase();
  if (!assetId || !keyId || !Number.isInteger(input.version) || input.version < 1) {
    throw new Error("INVALID_KEY_OBJECT_KEY");
  }
  return `assets/${assetId}/v${input.version}/${keyId}.aes128`;
}

/** Decrypt one HLS AES-128 CBC segment (PKCS7) for verification tests. */
export function decryptHlsSegment(input: {
  ciphertext: Buffer;
  key: Buffer;
  iv: Buffer;
}): Buffer {
  const decipher = createDecipheriv("aes-128-cbc", input.key, input.iv);
  return Buffer.concat([decipher.update(input.ciphertext), decipher.final()]);
}
