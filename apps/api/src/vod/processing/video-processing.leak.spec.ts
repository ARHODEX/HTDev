import { describe, expect, it } from "vitest";
import {
  VideoAssetStatus,
  VideoProcessingJobStatus,
} from "@zharfa/database";
import { VideoProcessingService } from "./video-processing.service";

describe("video processing public DTO key leakage", () => {
  it("job status never includes wrappedKey, key bytes, or key URN", async () => {
    const prisma = {
      videoProcessingJob: {
        findUnique: async () => ({
          id: "j1",
          videoAssetId: "a1",
          status: VideoProcessingJobStatus.SUCCEEDED,
          jobName: "video-transcode",
          attempts: 1,
          maxAttempts: 3,
          lastError: null,
          startedAt: new Date(),
          finishedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
          videoAsset: {
            id: "a1",
            courseId: "c1",
            status: VideoAssetStatus.READY_FOR_REVIEW,
            uploadedByProfileId: "p1",
            durationSeconds: 1.5,
            width: 640,
            height: 360,
          },
        }),
      },
    };
    const svc = new VideoProcessingService(prisma as never);
    const dto = await svc.getJobForOwner("j1");
    const json = JSON.stringify(dto);
    expect(dto.playable).toBe(false);
    expect(dto.encryption).toBe("HLS-AES-128");
    expect(json).not.toMatch(/wrappedKey/i);
    expect(json).not.toMatch(/urn:zharfa:vod-key/i);
    expect(json).not.toMatch(/masterObjectKey/i);
    expect(json).not.toMatch(/\.aes128/);
  });
});
