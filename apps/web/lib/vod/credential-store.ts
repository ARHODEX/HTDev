import {
  VOD_CREDENTIAL_COOKIE,
  VOD_CREDENTIAL_COOKIE_PATH,
} from "./constants";
import {
  sealVodVault,
  unsealVodVault,
  type VodCredentialEntry,
  type VodCredentialVault,
} from "./credential-crypto";
import { ensureVodRedisReady, getVodRedis, redisUrlConfigured } from "./redis-client";

/**
 * Server-side VOD credential store (Redis).
 * Keyed by authenticated userId + playback sessionId.
 * Values are AES-GCM sealed — never returned to the browser.
 *
 * Fail-closed when REDIS_URL is missing or Redis is unreachable.
 * No in-memory Map. No multi-entry mutable cookie vault (H2).
 */

const KEY_PREFIX = "vod:bff:cred:v1";

export type VodCookieWriter = {
  set: (
    name: string,
    value: string,
    options: {
      httpOnly: true;
      secure: boolean;
      sameSite: "lax";
      path: string;
      maxAge: number;
    },
  ) => void;
};

function credKey(userId: string, sessionId: string): string {
  return `${KEY_PREFIX}:${userId}:${sessionId}`;
}

function ttlSecondsFromExpiry(expiresAt: string): number {
  const ms = new Date(expiresAt).getTime() - Date.now();
  // Keep a small grace window for clock skew; never unbounded.
  return Math.max(5, Math.ceil(ms / 1000) + 5);
}

export function assertCredentialStoreConfigured(): void {
  if (!redisUrlConfigured()) {
    throw new Error("REDIS_URL_REQUIRED");
  }
}

export async function putCredential(
  entry: VodCredentialEntry,
): Promise<void> {
  assertCredentialStoreConfigured();
  await ensureVodRedisReady();
  if (entry.userId.length < 8 || entry.sessionId.length < 8) {
    throw new Error("INVALID_CREDENTIAL_BINDING");
  }
  // Single-entry vault envelope reuses existing AEAD helpers.
  const vault: VodCredentialVault = {
    v: 1,
    userId: entry.userId,
    entries: { [entry.sessionId]: entry },
  };
  const sealed = sealVodVault(vault);
  const redis = getVodRedis();
  const key = credKey(entry.userId, entry.sessionId);
  const ttl = ttlSecondsFromExpiry(entry.expiresAt);
  await redis.set(key, sealed, "EX", ttl);
}

export async function getCredential(
  userId: string,
  sessionId: string,
): Promise<VodCredentialEntry | null> {
  assertCredentialStoreConfigured();
  await ensureVodRedisReady();
  const raw = await getVodRedis().get(credKey(userId, sessionId));
  if (!raw) return null;
  const vault = unsealVodVault(raw);
  if (!vault || vault.userId !== userId) return null;
  const entry = vault.entries[sessionId];
  if (!entry || entry.userId !== userId || entry.sessionId !== sessionId) {
    return null;
  }
  return entry;
}

export async function deleteCredential(
  userId: string,
  sessionId: string,
): Promise<void> {
  assertCredentialStoreConfigured();
  await ensureVodRedisReady();
  await getVodRedis().del(credKey(userId, sessionId));
}

/**
 * Legacy multi-entry cookie cleanup (H2 migration).
 * Clears any leftover zharfa_vod_cred so it cannot be treated as a store.
 */
export function clearLegacyVodCredentialCookie(writer: VodCookieWriter): void {
  writer.set(VOD_CREDENTIAL_COOKIE, "", {
    httpOnly: true,
    secure:
      process.env.NODE_ENV === "production" &&
      process.env.ALLOW_INSECURE_HTTP !== "true",
    sameSite: "lax",
    path: VOD_CREDENTIAL_COOKIE_PATH,
    maxAge: 0,
  });
}

/** @deprecated use clearLegacyVodCredentialCookie — L1 fix: maxAge 0 must expire. */
export function clearVaultCookie(writer: VodCookieWriter): void {
  clearLegacyVodCredentialCookie(writer);
}
