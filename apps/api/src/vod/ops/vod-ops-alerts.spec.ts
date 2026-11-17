import { describe, expect, it, vi } from "vitest";
import { VodOpsSeverity } from "@zharfa/database";
import { VodOpsAlertsService } from "./vod-ops-alerts.service";

describe("VodOpsAlertsService", () => {
  it("creates open alert and dedupes by fingerprint", async () => {
    const created: unknown[] = [];
    const updated: unknown[] = [];
    const prisma = {
      vodOpsEvent: {
        count: vi.fn(async () => 0),
      },
      videoProcessingJob: {
        count: vi.fn(async () => 0),
      },
      vodOpsAlert: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: "a1",
            fingerprint: "redis_unavailable",
            status: "OPEN",
            hitCount: 1,
          }),
        create: vi.fn(async ({ data }: { data: unknown }) => {
          created.push(data);
          return { id: "a1", ...(data as object) };
        }),
        update: vi.fn(async ({ data }: { data: unknown }) => {
          updated.push(data);
        }),
        findMany: vi.fn(async () => [
          {
            id: "a1",
            fingerprint: "redis_unavailable",
            status: "OPEN",
            severity: VodOpsSeverity.CRITICAL,
          },
        ]),
      },
    };

    const svc = new VodOpsAlertsService(prisma as never);
    const health = [
      {
        id: "redis",
        label: "Redis",
        status: "unavailable" as const,
        detail: "down",
        checkedAt: new Date().toISOString(),
      },
    ];
    await svc.evaluateAndSync({ health });
    expect(created.length).toBe(1);
    await svc.evaluateAndSync({ health });
    expect(updated.length).toBeGreaterThan(0);
  });

  it("resolves alert when condition clears", async () => {
    const prisma = {
      vodOpsEvent: { count: vi.fn(async () => 0) },
      videoProcessingJob: { count: vi.fn(async () => 0) },
      vodOpsAlert: {
        findFirst: vi.fn(async () => null),
        create: vi.fn(),
        update: vi.fn(async () => ({})),
        findMany: vi.fn(async () => [
          {
            id: "a1",
            fingerprint: "redis_unavailable",
            status: "OPEN",
          },
        ]),
      },
    };
    const svc = new VodOpsAlertsService(prisma as never);
    await svc.evaluateAndSync({
      health: [
        {
          id: "redis",
          label: "Redis",
          status: "healthy",
          detail: "ok",
          checkedAt: new Date().toISOString(),
        },
      ],
    });
    expect(prisma.vodOpsAlert.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "RESOLVED" }),
      }),
    );
  });
});
