import {
  describe,
  it,
  expect,
  vi,
  afterEach,
} from "vitest";
import {
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { RateLimitStubGuard } from "./rate-limit.stub";

function setup(bucket = "otp_verify", count = 31) {
  vi.stubEnv("REDIS_URL", "");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("AUTH_RATE_LIMIT", "30");
  vi.stubEnv("AUTH_RATE_WINDOW_MS", "60000");

  const reflector = {
    get: vi.fn().mockReturnValue(bucket),
  } as unknown as Reflector;

  const guard = new RateLimitStubGuard(reflector);

  const redis = {
    eval: vi.fn().mockResolvedValue(count),
  };

  const state = guard as unknown as { redis: typeof redis; redisReady: boolean; maxMemoryBuckets: number; memory: Map<string, unknown> };
  state.redis = redis;
  state.redisReady = true;

  const ctx = {
    getHandler: () => function handler() {},
    switchToHttp: () => ({
      getRequest: () => ({
        headers: {},
        ip: "192.0.2.10",
      }),
    }),
  } as unknown as ExecutionContext;

  return { guard, redis, state, ctx };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Rate limiter security regression", () => {
  it("preserves HTTP 429 for OTP", async () => {
    const { guard, ctx } = setup();

    await expect(
      guard.canActivate(ctx),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
  });

  it("does not disable Redis after HTTP 429", async () => {
    const { guard, ctx, state } = setup();

    await expect(
      guard.canActivate(ctx),
    ).rejects.toBeInstanceOf(HttpException);

    expect(state.redisReady).toBe(true);
    expect(state.memory.size).toBe(0);
  });

  it("preserves HTTP 429 for VOD", async () => {
    const { guard, ctx } = setup("vod_delivery");

    await expect(
      guard.canActivate(ctx),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
  });

  it("allows requests within limit", async () => {
    const { guard, ctx } = setup("otp_verify", 30);

    await expect(
      guard.canActivate(ctx),
    ).resolves.toBe(true);
  });

  it("uses a single Redis Lua operation", async () => {
    const { guard, ctx, redis } =
      setup("otp_verify", 1);

    await guard.canActivate(ctx);

    expect(redis.eval).toHaveBeenCalledTimes(1);

    expect(redis.eval).toHaveBeenCalledWith(
      expect.stringContaining("PEXPIRE"),
      1,
      "zharfa:rl:otp_verify:192.0.2.10",
      "60000",
    );
  });
});

describe("Rate limiter extended hardening", () => {
  it("fails closed for OTP verification without Redis", async () => {
    const { guard, ctx, state } = setup("otp_verify");
    state.redisReady = false;

    await expect(
      guard.canActivate(ctx),
    ).rejects.toMatchObject({
      status: HttpStatus.SERVICE_UNAVAILABLE,
    });
  });

  it("fails closed for OTP requests without Redis", async () => {
    const { guard, ctx, state } = setup("otp_request");
    state.redisReady = false;

    await expect(
      guard.canActivate(ctx),
    ).rejects.toMatchObject({
      status: HttpStatus.SERVICE_UNAVAILABLE,
    });
  });

  it("fails closed when Redis fails during OTP verification", async () => {
    const { guard, ctx, redis } = setup("otp_verify");

    redis.eval.mockRejectedValueOnce(
      new Error("Simulated Redis failure"),
    );

    await expect(
      guard.canActivate(ctx),
    ).rejects.toMatchObject({
      status: HttpStatus.SERVICE_UNAVAILABLE,
    });
  });

  it("bounds fallback memory consumption", async () => {
    const { guard, ctx, state } = setup("default");

    state.redisReady = false;
    state.maxMemoryBuckets = 2;

    state.memory.set("test-one", {
      count: 1,
      resetAt: Date.now() + 60000,
    });

    state.memory.set("test-two", {
      count: 1,
      resetAt: Date.now() + 60000,
    });

    await expect(
      guard.canActivate(ctx),
    ).rejects.toMatchObject({
      status: HttpStatus.SERVICE_UNAVAILABLE,
    });

    expect(state.memory.size).toBe(2);
  });
});
