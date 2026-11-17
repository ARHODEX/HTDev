import { describe, expect, it, vi } from "vitest";
import {
  VideoAssetStatus,
  VideoProcessingJobStatus,
} from "@zharfa/database";
import { processVideoTranscode } from "./process-video-transcode.js";

describe("processVideoTranscode guards", () => {
  it("blocks concurrent RUNNING jobs for same asset", async () => {
    const prisma = {
      videoProcessingJob: {
        findUnique: vi.fn(async () => ({
          id: "j-new",
          status: VideoProcessingJobStatus.QUEUED,
          videoAssetId: "a1",
          videoAsset: {
            id: "a1",
            courseId: "c1",
            masterObjectKey: "courses/c1/assets/a1/source.mp4",
            status: VideoAssetStatus.UPLOADED,
          },
        })),
        findFirst: vi.fn(async () => ({
          id: "j-other",
          status: VideoProcessingJobStatus.RUNNING,
        })),
        update: vi.fn(async () => ({})),
      },
      videoAsset: {
        update: vi.fn(async () => ({})),
      },
    };

    const result = await processVideoTranscode(prisma as never, {
      processingJobId: "j-new",
      videoAssetId: "a1",
      idempotencyKey: "idem",
    });
    expect(result.outcome).toBe("failed");
    expect(result.reason).toBe("CONCURRENT_JOB_BLOCKED");
  });

  it("skips already succeeded jobs", async () => {
    const prisma = {
      videoProcessingJob: {
        findUnique: vi.fn(async () => ({
          id: "j1",
          status: VideoProcessingJobStatus.SUCCEEDED,
          videoAsset: { id: "a1" },
        })),
      },
    };
    const result = await processVideoTranscode(prisma as never, {
      processingJobId: "j1",
      videoAssetId: "a1",
      idempotencyKey: "idem",
    });
    expect(result.outcome).toBe("skipped");
  });
});
