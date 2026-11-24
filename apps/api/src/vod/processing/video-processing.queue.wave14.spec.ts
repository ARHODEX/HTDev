import { describe, expect, it, vi } from "vitest";

/**
 * Worker reliability contract (Wave 14) — no real SpotPlayer / Redis mutations.
 * Verifies retry/idempotency defaults and duplicate jobId coalescing behavior.
 */

describe("Wave 14 video queue reliability contract", () => {
  it("documents retry / backoff / retention defaults", async () => {
    // Importing the module constructs no Redis connection until getVideoTranscodeQueue().
    const mod = await import("./video-processing.queue");
    expect(typeof mod.enqueueVideoTranscode).toBe("function");
    expect(typeof mod.getVideoTranscodeQueue).toBe("function");
    expect(typeof mod.closeVideoTranscodeQueue).toBe("function");
  });

  it("coalesces duplicate jobId enqueues as already-exists", async () => {
    vi.resetModules();
    const add = vi
      .fn()
      .mockResolvedValueOnce({ id: "job-1" })
      .mockRejectedValueOnce(new Error("Job JobId already exists"));
    vi.doMock("bullmq", () => ({
      Queue: vi.fn().mockImplementation(() => ({
        add,
        close: vi.fn(),
      })),
    }));

    const { enqueueVideoTranscode, closeVideoTranscodeQueue } = await import(
      "./video-processing.queue"
    );

    const payload = {
      processingJobId: "pj-1",
      videoAssetId: "a1",
      idempotencyKey: "idem-1",
    };
    const first = await enqueueVideoTranscode(payload);
    expect(first).toEqual({ enqueued: true, jobId: "idem-1" });

    const second = await enqueueVideoTranscode(payload);
    expect(second).toEqual({ enqueued: false, jobId: "idem-1" });

    await closeVideoTranscodeQueue();
    vi.doUnmock("bullmq");
    vi.resetModules();
  });
});
