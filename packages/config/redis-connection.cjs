/**
 * Parse REDIS_URL into BullMQ / ioredis connection options.
 * Supports redis://host:port/db (pathname) so staging can isolate queues.
 *
 * @param {string} [redisUrl]
 * @returns {{ host: string, port: number, password?: string, db?: number, maxRetriesPerRequest: null }}
 */
function parseRedisConnection(redisUrl) {
  const raw = (redisUrl ?? process.env.REDIS_URL ?? "redis://127.0.0.1:6379").trim();
  const url = new URL(raw);
  const pathDb = url.pathname.replace(/^\//, "");
  const db =
    pathDb !== "" && /^\d+$/.test(pathDb) ? Number(pathDb) : undefined;
  return {
    host: url.hostname || "127.0.0.1",
    port: Number(url.port || 6379),
    password: url.password || undefined,
    ...(db !== undefined ? { db } : {}),
    maxRetriesPerRequest: null,
  };
}

module.exports = { parseRedisConnection };
