import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import type { ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { RateLimitStubGuard } from "./rate-limit.stub";

async function waitUntil(
  condition: () => boolean,
  timeout = 20000,
) {
  const deadline = Date.now() + timeout;

  while (!condition()) {
    if (Date.now() >= deadline) {
      throw new Error("Redis readiness timeout");
    }

    await new Promise((resolve) =>
      setTimeout(resolve, 100),
    );
  }
}

describe("Redis reconnection security", () => {
  const container = process.env.SECURITY_TEST_REDIS_CONTAINER ?? "";
  const url = process.env.SECURITY_TEST_REDIS_URL ?? "";

  if (
    !/^zharfa-security-redis-\d+$/.test(container) ||
    !/^redis:\/\/127\.0\.0\.1:\d+$/.test(url)
  ) {
    it.skip("Requires disposable Redis instance", () => {});
    return;
  }

  it("fails closed during outage and recovers after reconnect", async () => {
    vi.stubEnv("REDIS_URL", url);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_RATE_LIMIT", "2");
    vi.stubEnv("AUTH_RATE_WINDOW_MS", "60000");

    const reflector = {
      get: () => "otp_verify",
    } as unknown as Reflector;

    const guard = new RateLimitStubGuard(reflector);

    const state = guard as unknown as {
      redisReady: boolean;
      memory: Map<string, unknown>;
    };

    const context = (ip: string) => ({
      getHandler: () => function handler() {},
      switchToHttp: () => ({
        getRequest: () => ({
          headers: {},
          ip,
        }),
      }),
    }) as unknown as ExecutionContext;

    try {
      await waitUntil(() => state.redisReady);

      const first = context("192.0.2.10");

      await expect(guard.canActivate(first))
        .resolves.toBe(true);

      await expect(guard.canActivate(first))
        .resolves.toBe(true);

      await expect(guard.canActivate(first))
        .rejects.toMatchObject({ status: 429 });

      expect(state.memory.size).toBe(0);

      execFileSync("docker", [
        "stop", "-t", "2", container,
      ], {
        timeout: 10000,
        stdio: "ignore",
      });

      await waitUntil(() => !state.redisReady);

      await expect(
        guard.canActivate(context("192.0.2.11")),
      ).rejects.toMatchObject({ status: 503 });

      expect(state.memory.size).toBe(0);

      execFileSync("docker", [
        "start", container,
      ], {
        timeout: 10000,
        stdio: "ignore",
      });

      await waitUntil(() => state.redisReady);

      const recovered = context("192.0.2.12");

      await expect(guard.canActivate(recovered))
        .resolves.toBe(true);

      await expect(guard.canActivate(recovered))
        .resolves.toBe(true);

      await expect(guard.canActivate(recovered))
        .rejects.toMatchObject({ status: 429 });

      expect(state.memory.size).toBe(0);

      console.log("REDIS_FAIL_CLOSED_CONFIRMED");
      console.log("REDIS_RECONNECTION_CONFIRMED");
      console.log("REDIS_RATE_LIMIT_RECOVERY_CONFIRMED");
    } finally {
      await guard.onModuleDestroy();
      vi.unstubAllEnvs();
    }
  }, 60000);
});
