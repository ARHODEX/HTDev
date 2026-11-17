import { describe, expect, it, vi } from "vitest";
import { VodOpsTelemetryService } from "./vod-ops-telemetry.service";

describe("VodOpsTelemetryService isolation", () => {
  it("never throws to caller when prisma create fails", async () => {
    const prisma = {
      vodOpsEvent: {
        create: vi.fn(async () => {
          throw new Error("db down");
        }),
      },
    };
    const svc = new VodOpsTelemetryService(prisma as never);
    expect(() =>
      svc.emit({
        category: "playback",
        eventName: "playback.authorize",
        outcome: "SUCCESS",
      }),
    ).not.toThrow();
    // allow microtask
    await new Promise((r) => setTimeout(r, 20));
    expect(svc.getEmitFailureCount()).toBeGreaterThan(0);
  });

  it("treats dedupe unique conflicts as non-failures", async () => {
    const prisma = {
      vodOpsEvent: {
        create: vi.fn(async () => {
          throw new Error("Unique constraint failed on dedupeKey");
        }),
      },
    };
    const svc = new VodOpsTelemetryService(prisma as never);
    const before = svc.getEmitFailureCount();
    svc.emit({
      category: "session",
      eventName: "session.create",
      outcome: "SUCCESS",
      dedupeKey: "x",
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(svc.getEmitFailureCount()).toBe(before);
  });

  it("skips DB row for high-volume delivery SUCCESS (counter path)", async () => {
    const create = vi.fn(async () => ({ id: "e1" }));
    const prisma = { vodOpsEvent: { create } };
    const svc = new VodOpsTelemetryService(prisma as never);
    // Force redis path to no-op by leaving REDIS_URL unset / failed.
    svc.emit({
      category: "delivery",
      eventName: "delivery.authorize",
      outcome: "SUCCESS",
      bumpCounter: true,
    });
    svc.emit({
      category: "delivery",
      eventName: "delivery.key",
      outcome: "SUCCESS",
      bumpCounter: true,
    });
    await new Promise((r) => setTimeout(r, 30));
    expect(create).not.toHaveBeenCalled();

    svc.emit({
      category: "delivery",
      eventName: "delivery.key",
      outcome: "DENIED",
      bumpCounter: true,
    });
    await new Promise((r) => setTimeout(r, 30));
    expect(create).toHaveBeenCalledTimes(1);
  });
});
