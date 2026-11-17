import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
} from "node:crypto";

/**
 * HLS AES-128 content-key helpers (Phase 5).
 *
 * - Content key: 16 cryptographically random bytes (AES-128)
 * - IV: 16 cryptographically random bytes (constant IV for VOD package)
 * - At-rest wrap: AES-256-GCM over JSON hex payload (same pattern as SpotPlayer secrets)
 * - Raw key bytes live only under VIDEO_KEY_ROOT via ObjectStorageAdapter — never in package root
 * - Playlist URI is a non-HTTP URN (deny-by-default; no public key endpoint in Phase 5)
 *
 * This is segment encryption, NOT Widevine/FairPlay/PlayReady DRM.
 */

export const HLS_AES128_ALGORITHM = "HLS-AES-128";

export type ContentKeyMaterial = {
  keyId: string;
  /** 16-byte AES-128 key */
  key: Buffer;
  /** 16-byte IV */
  iv: Buffer;
};

/**
 * Prefer dedicated VOD_CONTENT_KEY_SECRET (independent of SESSION_SECRET).
 * Dev-only fallback string if unset — Production must set VOD_CONTENT_KEY_SECRET.
 * Rotating this secret makes historical wrappedKey rows unrecoverable without re-wrap.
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

export function generateContentKeyMaterial(): ContentKeyMaterial {
  return {
    keyId: randomUUID().replace(/-/g, ""),
    key: randomBytes(16),
    iv: randomBytes(16),
  };
}

/** Opaque playlist URI — not fetchable; Phase 6+ may authorize by keyId. */
export function contentKeyUrn(keyId: string): string {
  const id = keyId.replace(/[^a-f0-9]/gi, "").toLowerCase();
  if (id.length < 16) throw new Error("INVALID_KEY_ID");
  return `urn:zharfa:vod-key:${id}`;
}

export function buildKeyObjectKey(input: {
  assetId: string;
  version: number;
  keyId: string;
}): string {
  const assetId = input.assetId.replace(/[^a-zA-Z0-9_-]/g, "");
  const keyId = input.keyId.replace(/[^a-f0-9]/gi, "").toLowerCase();
  if (!assetId || !keyId) throw new Error("INVALID_KEY_OBJECT_KEY");
  return `assets/${assetId}/v${input.version}/${keyId}.aes128`;
}

/**
 * Wrap key+iv for DB `VideoContentKey.wrappedKey` (ciphertext only).
 * Never log the returned value's plaintext form.
 */
export function wrapContentKeyMaterial(material: ContentKeyMaterial): string {
  const payload = JSON.stringify({
    k: material.key.toString("hex"),
    iv: material.iv.toString("hex"),
    alg: HLS_AES128_ALGORITHM,
  });
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", wrapKek(), iv);
  const enc = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

export function unwrapContentKeyMaterial(
  wrapped: string,
): { key: Buffer; iv: Buffer } | null {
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
    if (!parsed.k || !parsed.iv) return null;
    const key = Buffer.from(parsed.k, "hex");
    const iv = Buffer.from(parsed.iv, "hex");
    if (key.length !== 16 || iv.length !== 16) return null;
    return { key, iv };
  } catch {
    return null;
  }
}

/** Redact anything that looks like key material from log/API strings. */
export function assertNoKeyMaterialLeak(payload: unknown): string[] {
  const leaks: string[] = [];
  const walk = (value: unknown, path: string) => {
    if (value == null) return;
    if (typeof value === "string") {
      if (/wrappedKey|contentKey|encryptionKey|aes128/i.test(path.split(".").pop() || "")) {
        if (value.length > 0) leaks.push(path);
      }
      if (/urn:zharfa:vod-key:[a-f0-9]{16,}/i.test(value) && /job|api|response/i.test(path)) {
        // URN in API job payloads is discouraged in Phase 5 public DTOs
        leaks.push(`${path}:key_urn`);
      }
      // 32-hex IV or 32-hex key sitting alone in a field named suspiciously
      if (
        /^(?:[a-f0-9]{32})$/i.test(value) &&
        /key|iv|secret/i.test(path)
      ) {
        leaks.push(path);
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((v, i) => walk(v, `${path}[${i}]`));
      return;
    }
    if (typeof value === "object") {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        walk(v, path ? `${path}.${k}` : k);
      }
    }
  };
  walk(payload, "$");
  return leaks;
}

/**
 * Decrypt one HLS AES-128 CBC segment (PKCS7) for verification tests.
 */
export function decryptHlsSegment(input: {
  ciphertext: Buffer;
  key: Buffer;
  iv: Buffer;
}): Buffer {
  const decipher = createDecipheriv("aes-128-cbc", input.key, input.iv);
  return Buffer.concat([decipher.update(input.ciphertext), decipher.final()]);
}

export function looksLikeMpegTs(buf: Buffer): boolean {
  if (buf.length < 188) return false;
  // Sync byte 0x47 at start of packets
  let hits = 0;
  for (let i = 0; i + 188 <= Math.min(buf.length, 188 * 8); i += 188) {
    if (buf[i] === 0x47) hits++;
  }
  return hits >= 2;
}
