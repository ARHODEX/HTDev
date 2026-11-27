import { trustedClientIp } from "@zharfa/config/client-ip";
import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  OnModuleDestroy,
  ServiceUnavailableException,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import Redis from "ioredis";

export const RATE_LIMIT_KEY = "rate_limit_bucket";
export const RateLimitBucket = (bucket: string) =>
  SetMetadata(RATE_LIMIT_KEY, bucket);

type BucketState = { count: number; resetAt: number };

/**
 * Auth rate limiter: Redis when REDIS_URL is reachable, otherwise in-memory.
 * In-memory is the local/dev default and is process-local (not multi-instance safe).
 * Production OTP and VOD endpoints fail closed if the shared store is unavailable.
 */
@Injectable()
export class RateLimitStubGuard implements CanActivate, OnModuleDestroy {
  private readonly logger = new Logger(RateLimitStubGuard.name);
  private readonly memory = new Map<string, BucketState>();
  private readonly limit = Number(process.env.AUTH_RATE_LIMIT ?? 30);
  private readonly windowMs = Number(
    process.env.AUTH_RATE_WINDOW_MS ?? 60_000,
  );
  private redis: Redis | null = null;
  private redisReady = false;
  private readonly maxMemoryBuckets = 10000;

  constructor(private readonly reflector: Reflector) {
    if (
      !Number.isSafeInteger(this.limit) ||
      this.limit <= 0 ||
      !Number.isSafeInteger(this.windowMs) ||
      this.windowMs <= 0
    ) {
      throw new Error("Invalid rate limit configuration");
    }

    const url = process.env.REDIS_URL?.trim();
    if (!url) {
      this.logger.log("Auth rate limit: in-memory (REDIS_URL unset)");
      return;
    }
    try {
      this.redis = new Redis(url, {
        maxRetriesPerRequest: 1,
        connectTimeout: 3000,
        commandTimeout: 2000,
        enableOfflineQueue: false,
        enableReadyCheck: true,
        lazyConnect: true,
        retryStrategy: (times) => Math.min(times * 200, 5000),
      });
      this.redis.on("ready", () => {
        this.redisReady = true;
      });

      this.redis.on("close", () => {
        this.redisReady = false;
      });

      this.redis.on("reconnecting", () => {
        this.redisReady = false;
      });

      this.redis.on("end", () => {
        this.redisReady = false;
      });

      this.redis.on("error", () => {
        this.redisReady = this.redis?.status === "ready";
      });

      void this.redis
        .connect()
        .then(() => {
          this.redisReady = this.redis?.status === "ready";
          this.logger.log("Auth rate limit: Redis-backed");
        })
        .catch((err: unknown) => {
          this.redisReady = false;
          this.logger.warn(
            `Auth rate limit: Redis unavailable, falling back to memory (${
              err instanceof Error ? err.message : "error"
            })`,
          );
        });
    } catch (err) {
      this.redis = null;
      this.logger.warn(
        `Auth rate limit: Redis init failed, using memory (${
          err instanceof Error ? err.message : "error"
        })`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.redisReady = false;

    if (this.redis) {
      this.redis.disconnect();
      this.redis = null;
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const bucketName =
      this.reflector.get<string>(RATE_LIMIT_KEY, context.getHandler()) ??
      "default";
    const req = context.switchToHttp().getRequest<Request>();
    const ip = trustedClientIp(req.headers, req.socket?.remoteAddress ?? req.ip ?? "unknown");
    const key = `zharfa:rl:${bucketName}:${ip}`;

    const isVodBucket = bucketName.startsWith("vod_");
    const sharedLimitRequired = isVodBucket || bucketName.startsWith("otp_");
    const production = process.env.NODE_ENV === "production";

    if (this.redis && this.redisReady) {
      try {
        return await this.hitRedis(key);
      } catch (err) {
        if (
          err instanceof HttpException &&
          err.getStatus() === HttpStatus.TOO_MANY_REQUESTS
        ) {
          throw err;
        }

        this.logger.warn(
          `Auth rate limit Redis error (${
            err instanceof Error ? err.message : "error"
          })`,
        );
        // Authentication and VOD must share limits across production instances.
        if (production && sharedLimitRequired) {
          throw new ServiceUnavailableException(
            isVodBucket
              ? "محدودکنندهٔ نرخ پخش در دسترس نیست."
              : "بررسی محدودیت درخواست موقتاً امکان‌پذیر نیست.",
          );
        }
        this.redisReady = this.redis?.status === "ready";
        this.logger.warn(
          `Auth rate limit: falling back to process-local memory (development/non-protected buckets only)`,
        );
      }
    } else if (production && sharedLimitRequired) {
      // No shared Redis → refuse rather than pretend multi-instance safety.
      throw new ServiceUnavailableException(
        isVodBucket
              ? "محدودکنندهٔ نرخ پخش در دسترس نیست."
              : "بررسی محدودیت درخواست موقتاً امکان‌پذیر نیست.",
      );
    }

    // Process-local memory: development / non-VOD buckets only when Redis absent.
    return this.hitMemory(key);
  }

  private async hitRedis(key: string): Promise<boolean> {
    const redis = this.redis!;
    const count = Number(
      await redis.eval(
        `
        local count = redis.call('INCR', KEYS[1])
        if count == 1 or redis.call('PTTL', KEYS[1]) == -1 then
          redis.call('PEXPIRE', KEYS[1], ARGV[1])
        end
        return count
        `,
        1,
        key,
        String(this.windowMs),
      ),
    );
    if (count > this.limit) {
      throwTooMany();
    }
    return true;
  }

  private hitMemory(key: string): boolean {
    const now = Date.now();
    if (this.memory.size > 256) {
      for (const [storedKey, bucket] of this.memory) {
        if (bucket.resetAt <= now) this.memory.delete(storedKey);
      }
    }
    const existing = this.memory.get(key);

    if (!existing || existing.resetAt <= now) {
      if (!existing && this.memory.size >= this.maxMemoryBuckets) {
        throw new ServiceUnavailableException(
          "Rate limiter capacity exceeded",
        );
      }

      this.memory.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }

    if (existing.count >= this.limit) {
      throwTooMany();
    }

    existing.count += 1;
    return true;
  }
}

function throwTooMany(): never {
  throw new HttpException(
    {
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
      message: "تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.",
      error: "Too Many Requests",
    },
    HttpStatus.TOO_MANY_REQUESTS,
  );
}
