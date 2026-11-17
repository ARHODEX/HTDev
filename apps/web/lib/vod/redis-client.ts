import Redis from "ioredis";

/**
 * Shared Redis client for VOD BFF credentials.
 * Fail-closed when REDIS_URL is unset or unreachable — never falls back to
 * an in-memory Map or multi-entry cookie vault.
 */

let client: Redis | null = null;
let connectAttempted = false;
let lastError: string | null = null;

export function redisUrlConfigured(): boolean {
  return Boolean(process.env.REDIS_URL?.trim());
}

export function getVodRedis(): Redis {
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    throw new Error("REDIS_URL_REQUIRED");
  }
  if (!client) {
    client = new Redis(url, {
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
      lazyConnect: true,
    });
    client.on("error", (err) => {
      lastError = err instanceof Error ? err.message : "redis_error";
    });
  }
  return client;
}

export async function ensureVodRedisReady(): Promise<void> {
  const redis = getVodRedis();
  if (redis.status === "ready") return;
  if (!connectAttempted || redis.status === "end" || redis.status === "wait") {
    connectAttempted = true;
    try {
      if (redis.status !== "connecting") {
        await redis.connect();
      }
      await redis.ping();
      lastError = null;
    } catch (err) {
      lastError = err instanceof Error ? err.message : "redis_connect_failed";
      throw new Error("REDIS_UNAVAILABLE");
    }
  } else if (redis.status === "connecting") {
    await redis.ping();
  }
}

export function vodRedisLastError(): string | null {
  return lastError;
}

/** Test helper — reset singleton between suites. */
export async function resetVodRedisForTests(): Promise<void> {
  if (client) {
    try {
      await client.quit();
    } catch {
      client.disconnect();
    }
  }
  client = null;
  connectAttempted = false;
  lastError = null;
}
