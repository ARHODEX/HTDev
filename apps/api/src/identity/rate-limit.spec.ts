import { type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RateLimitStubGuard } from "./rate-limit.stub";

describe("authentication rate-limit boundaries", () => {
  afterEach(() => vi.unstubAllEnvs());
  function fixture() {
    vi.stubEnv("REDIS_URL", "");
    vi.stubEnv("AUTH_RATE_LIMIT", "1");
    const reflector = new Reflector();
    vi.spyOn(reflector, "get").mockReturnValue("otp_request");
    const guard = new RateLimitStubGuard(reflector);
    const context = { getHandler: () => () => {}, switchToHttp: () => ({ getRequest: () => ({ headers: {}, ip: "127.0.0.1" }) }) } as unknown as ExecutionContext;
    return { guard, context };
  }
  it("does not turn a Redis 429 into an allowed memory request", async () => {
    const { guard, context } = fixture();
    Object.assign(guard, { redisReady: true, redis: { eval: vi.fn().mockResolvedValue(2) } });
    await expect(guard.canActivate(context)).rejects.toMatchObject({ status: 429 });
  });
  it("fails closed when shared authentication limits are unavailable in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { guard, context } = fixture();
    await expect(guard.canActivate(context)).rejects.toMatchObject({ status: 503 });
  });
});
