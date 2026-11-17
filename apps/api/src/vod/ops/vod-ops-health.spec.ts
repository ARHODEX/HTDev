import { describe, expect, it, vi, afterEach } from "vitest";
import { VodOpsHealthService } from "./vod-ops-health.service";

describe("VodOpsHealthService worker liveness", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("marks worker unavailable when /health is unreachable (not healthy from stale RUNNING)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("ECONNREFUSED");
      }),
    );

    const prisma = {
      videoProcessingJob: {
        findFirst: vi.fn(async () => ({
          id: "stale",
          status: "RUNNING",
          startedAt: new Date(Date.now() - 2 * 3600_000),
          updatedAt: new Date(Date.now() - 2 * 3600_000),
        })),
      },
      vodOpsEvent: {
        count: vi.fn(async () => 0),
      },
      $queryRaw: vi.fn(async () => [{ ok: 1 }]),
    };
    const storage = {
      backendId: "local",
      exists: vi.fn(async () => false),
    };

    const svc = new VodOpsHealthService(prisma as never, storage as never);
    // Exercise private checkWorker via collect — stub redis/bullmq side effects by
    // calling the private method through bracket access for a focused assertion.
    const worker = await (
      svc as unknown as {
        checkWorker: (checkedAt: string) => Promise<{
          id: string;
          status: string;
          detail: string;
        }>;
      }
    ).checkWorker(new Date().toISOString());

    expect(worker.id).toBe("worker");
    expect(worker.status).toBe("unavailable");
    expect(worker.detail).not.toMatch(/healthy/i);
    expect(worker.detail).toMatch(/unreachable|liveness/i);
  });

  it("marks worker degraded (not healthy) when /health down but recent SUCCEEDED exists", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("ECONNREFUSED");
      }),
    );
    const prisma = {
      videoProcessingJob: {
        findFirst: vi.fn(async () => ({
          id: "ok",
          status: "SUCCEEDED",
          finishedAt: new Date(),
          updatedAt: new Date(),
        })),
      },
    };
    const storage = { backendId: "local", exists: vi.fn(async () => false) };
    const svc = new VodOpsHealthService(prisma as never, storage as never);
    const worker = await (
      svc as unknown as {
        checkWorker: (checkedAt: string) => Promise<{
          status: string;
          detail: string;
        }>;
      }
    ).checkWorker(new Date().toISOString());

    expect(worker.status).toBe("degraded");
    expect(worker.detail).toMatch(/liveness unverified/i);
  });
});
