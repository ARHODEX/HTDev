/**
 * Deterministic M-83-1 coverage: P2002 on first create → 409 revision_conflict.
 * Complements the parallel integration race (which may serialize on some DBs).
 */
import { HttpException } from "@nestjs/common";
import {
  EnrollmentAccessSource,
  Prisma,
  UserRole,
  VideoPlaybackProvider,
} from "@zharfa/database";
import { describe, expect, it, vi } from "vitest";
import { entitlementForPrisma } from "../../entitlement/test-entitlement";
import { PlaybackProgressService } from "./playback-progress.service";

function entitlementPrismaExtras() {
  return {
    enrollment: {
      findUnique: vi.fn(async () => ({
        id: "e1",
        accessSource: EnrollmentAccessSource.FREE_COURSE,
        revokedAt: null,
        accessGeneration: 1,
      })),
    },
    order: {
      findFirst: vi.fn(),
      findMany: vi.fn(async () => []),
    },
    spotPlayerLicense: {
      findUnique: vi.fn(async () => null),
    },
  };
}

describe("M-83-1 P2002 first-create handling (unit)", () => {
  it("maps unique conflict to 409 with current DTO (does not overwrite)", async () => {
    const currentRow = {
      courseId: "c1",
      lessonId: "l1",
      positionSeconds: new Prisma.Decimal(15),
      durationSeconds: new Prisma.Decimal(600),
      completed: false,
      completedAt: null,
      revision: 1,
      updatedAt: new Date(),
    };

    let findUniqueCalls = 0;
    const prisma = {
      lessonPlaybackProgress: {
        findUnique: vi.fn(async () => {
          findUniqueCalls += 1;
          // First lookup (existing check) → null; post-P2002 re-read → winner.
          return findUniqueCalls === 1 ? null : currentRow;
        }),
        create: vi.fn(async () => {
          throw new Prisma.PrismaClientKnownRequestError("Unique", {
            code: "P2002",
            clientVersion: "test",
            meta: { target: ["userId", "lessonId"] },
          });
        }),
        updateMany: vi.fn(),
      },
      course: {
        findUnique: vi.fn(async () => ({
          id: "c1",
          offerKind: "FREE",
          publicationStatus: "PUBLISHED",
        })),
      },
      lesson: {
        findUnique: vi.fn(async () => ({
          id: "l1",
          courseId: "c1",
          reviewStatus: "PUBLISHED",
          playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
          activeVideoAssetId: null,
          durationMinutes: 10,
          isPreview: false,
          videoAsset: "/media/x.mp4",
        })),
      },
      ...entitlementPrismaExtras(),
      instructorProfile: { findUnique: vi.fn() },
      courseInstructor: { findUnique: vi.fn() },
      videoAsset: { findUnique: vi.fn() },
    };

    const sessions = {
      requireValidSession: vi.fn(),
    };

    const service = new PlaybackProgressService(
      prisma as never,
      sessions as never,
      entitlementForPrisma(prisma),
    );

    await expect(
      service.upsertLessonProgress(
        { userId: "u1", role: UserRole.STUDENT },
        {
          courseId: "c1",
          lessonId: "l1",
          positionSeconds: 40,
          revision: 0,
        },
      ),
    ).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(HttpException);
      const ex = err as HttpException;
      expect(ex.getStatus()).toBe(409);
      const body = ex.getResponse() as {
        error: string;
        current: { positionSeconds: number; revision: number };
      };
      expect(body.error).toBe("revision_conflict");
      expect(body.current.revision).toBe(1);
      expect(body.current.positionSeconds).toBe(15);
      return true;
    });

    expect(prisma.lessonPlaybackProgress.create).toHaveBeenCalledOnce();
    expect(prisma.lessonPlaybackProgress.updateMany).not.toHaveBeenCalled();
  });

  it("rethrows non-P2002 Prisma errors", async () => {
    const prisma = {
      lessonPlaybackProgress: {
        findUnique: vi.fn(async () => null),
        create: vi.fn(async () => {
          throw new Prisma.PrismaClientKnownRequestError("boom", {
            code: "P2003",
            clientVersion: "test",
          });
        }),
      },
      course: {
        findUnique: vi.fn(async () => ({
          id: "c1",
          offerKind: "FREE",
          publicationStatus: "PUBLISHED",
        })),
      },
      lesson: {
        findUnique: vi.fn(async () => ({
          id: "l1",
          courseId: "c1",
          reviewStatus: "PUBLISHED",
          playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
          activeVideoAssetId: null,
          durationMinutes: 10,
          isPreview: false,
          videoAsset: "/media/x.mp4",
        })),
      },
      ...entitlementPrismaExtras(),
      instructorProfile: { findUnique: vi.fn() },
      courseInstructor: { findUnique: vi.fn() },
      videoAsset: { findUnique: vi.fn() },
    };

    const service = new PlaybackProgressService(
      prisma as never,
      { requireValidSession: vi.fn() } as never,
      entitlementForPrisma(prisma),
    );

    await expect(
      service.upsertLessonProgress(
        { userId: "u1", role: UserRole.STUDENT },
        {
          courseId: "c1",
          lessonId: "l1",
          positionSeconds: 10,
          revision: 0,
        },
      ),
    ).rejects.toMatchObject({ code: "P2003" });
  });
});
