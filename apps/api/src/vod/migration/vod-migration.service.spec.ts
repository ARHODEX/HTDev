import { describe, expect, it, vi } from "vitest";
import { VideoAssetStatus, VideoPlaybackProvider } from "@zharfa/database";
import { VodMigrationService } from "./vod-migration.service";

describe("VodMigrationService cutover guards", () => {
  it("refuses cutover without confirm", async () => {
    const svc = new VodMigrationService(
      { lesson: { findUnique: vi.fn() } } as never,
      { record: vi.fn() } as never,
    );
    await expect(
      svc.cutover({
        lessonId: "lesson1",
        videoAssetId: "asset1",
        confirm: false,
      }),
    ).rejects.toThrow(/confirm/);
  });

  it("refuses cutover when asset not approved", async () => {
    const prisma = {
      lesson: {
        findUnique: vi.fn(async () => ({
          id: "lesson1",
          courseId: "c1",
          playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
          activeVideoAssetId: null,
          videoAsset: "/media/lessons/a.mp4",
        })),
      },
      videoAsset: {
        findUnique: vi.fn(async () => ({
          id: "asset1",
          courseId: "c1",
          lessonId: "lesson1",
          status: VideoAssetStatus.READY_FOR_REVIEW,
          versions: [{ id: "v1" }],
          contentKeys: [{ id: "k1" }],
        })),
      },
      $transaction: vi.fn(),
    };
    const svc = new VodMigrationService(
      prisma as never,
      { record: vi.fn() } as never,
    );
    await expect(
      svc.cutover({
        lessonId: "lesson1",
        videoAssetId: "asset1",
        confirm: true,
      }),
    ).rejects.toThrow(/APPROVED|PUBLISHED/);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("refuses cross-course asset binding", async () => {
    const prisma = {
      lesson: {
        findUnique: vi.fn(async () => ({
          id: "lesson1",
          courseId: "c1",
          playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
          activeVideoAssetId: null,
          videoAsset: "/media/lessons/a.mp4",
        })),
      },
      videoAsset: {
        findUnique: vi.fn(async () => ({
          id: "asset1",
          courseId: "c2",
          lessonId: "lesson1",
          status: VideoAssetStatus.APPROVED,
          versions: [{ id: "v1" }],
          contentKeys: [{ id: "k1" }],
        })),
      },
      $transaction: vi.fn(),
    };
    const svc = new VodMigrationService(
      prisma as never,
      { record: vi.fn() } as never,
    );
    await expect(
      svc.cutover({
        lessonId: "lesson1",
        videoAssetId: "asset1",
        confirm: true,
      }),
    ).rejects.toThrow(/دوره/);
  });
});
