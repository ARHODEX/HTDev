import { Reflector } from "@nestjs/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RATE_LIMIT_KEY, RateLimitStubGuard } from "../../identity/rate-limit.stub";

describe("vod delivery rate-limit fail-closed", () => {
  const prev = {
    nodeEnv: process.env.NODE_ENV,
    redis: process.env.REDIS_URL,
  };

  afterEach(() => {
    process.env.NODE_ENV = prev.nodeEnv;
    if (prev.redis === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = prev.redis;
  });

  it("production vod_delivery_key without Redis fails closed", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.REDIS_URL;

    const reflector = {
      get: vi.fn().mockReturnValue("vod_delivery_key"),
    } as unknown as Reflector;
    const guard = new RateLimitStubGuard(reflector);
    const ctx = {
      getHandler: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          ip: "127.0.0.1",
          headers: {},
        }),
      }),
    };

    await expect(guard.canActivate(ctx as never)).rejects.toThrow(
      /Redis|نرخ پخش|محدودکننده/,
    );
    await guard.onModuleDestroy();
  });

  it("metadata key constant remains available for vod buckets", () => {
    expect(RATE_LIMIT_KEY).toBe("rate_limit_bucket");
  });
});
