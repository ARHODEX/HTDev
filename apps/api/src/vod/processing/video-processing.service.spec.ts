import { describe, expect, it, vi } from "vitest";
import {
  VideoAssetStatus,
  VideoProcessingJobStatus,
} from "@zharfa/database";
import { VideoProcessingService } from "./video-processing.service";

vi.mock("./video-processing.queue", () => ({
  enqueueVideoTranscode: vi.fn(async () => ({
    enqueued: true,
    jobId: "idem-1",
  })),
  closeVideoTranscodeQueue: vi.fn(async () => undefined),
}));

describe("VideoProcessingService single-flight / cancel", () => {
  it("rejects enqueue when QUEUED/RUNNING job exists", async () => {
    const prisma = {
      videoAsset: {
        findUnique: vi.fn(async () => ({
          id: "a1",
          courseId: "c1",
          status: VideoAssetStatus.UPLOADED,
          masterObjectKey: "courses/c1/assets/a1/source.mp4",
          uploadedByProfileId: "p1",
        })),
      },
      videoProcessingJob: {
        findFirst: vi.fn(async () => ({
          id: "j-active",
          status: VideoProcessingJobStatus.RUNNING,
        })),
        create: vi.fn(),
      },
      courseInstructor: {
        findUnique: vi.fn(async () => ({ id: "ci" })),
      },
    };
    const svc = new VideoProcessingService(prisma as never);
    await expect(svc.enqueueForOwner("a1")).rejects.toThrow(/فعال/);
    expect(prisma.videoProcessingJob.create).not.toHaveBeenCalled();
  });

  it("marks QUEUED job canceled without touching Lesson", async () => {
    const lessonUpdate = vi.fn();
    const prisma = {
      videoProcessingJob: {
        findUnique: vi.fn(async () => ({
          id: "j1",
          videoAssetId: "a1",
          status: VideoProcessingJobStatus.QUEUED,
          videoAsset: { id: "a1", uploadedByProfileId: "p1", courseId: "c1" },
        })),
        update: vi.fn(async ({ data }: { data: { status: string } }) => ({
          id: "j1",
          status: data.status,
        })),
      },
      videoAsset: {
        updateMany: vi.fn(async () => ({ count: 0 })),
        findUnique: vi.fn(async () => ({
          id: "a1",
          courseId: "c1",
          uploadedByProfileId: "p1",
        })),
      },
      courseInstructor: {
        findUnique: vi.fn(async () => ({ id: "ci" })),
      },
      lesson: { update: lessonUpdate },
    };
    const svc = new VideoProcessingService(prisma as never);
    const out = await svc.cancelForOwner("j1");
    expect(out.status).toBe(VideoProcessingJobStatus.CANCELED);
    expect(lessonUpdate).not.toHaveBeenCalled();
  });
});
