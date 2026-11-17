import { describe, expect, it, vi } from "vitest";
import {
  CourseOfferKind,
  CoursePublicationStatus,
} from "@zharfa/database";
import { entitlementForPrisma } from "../entitlement/test-entitlement";
import { SpotPlayerService } from "./spotplayer.service";

describe("SpotPlayerService.listMyFreeEnrollments", () => {
  it("returns published FREE enrollments for ownership / on-site playback", async () => {
    const findMany = vi.fn(async () => [
      {
        id: "en1",
        courseId: "c1",
        createdAt: new Date("2026-11-17T12:00:00.000Z"),
        course: {
          id: "c1",
          slug: "git-daily",
          title: "Git روزانه",
          coverAsset: null,
          offerKind: CourseOfferKind.FREE,
        },
      },
    ]);
    const prisma = {
      enrollment: { findMany },
      spotPlayerLicense: { findMany: vi.fn(async () => []) },
      spotPlayerSetting: {
        findUnique: vi.fn(async () => ({
          id: "default",
          technicalEnabled: false,
          testMode: true,
          credentialsStatus: "MISSING",
          apiKeyEncrypted: null,
          licenseEndpoint: "",
        })),
      },
    };
    const svc = new SpotPlayerService(
      prisma as never,
      entitlementForPrisma(prisma),
    );
    const rows = await svc.listMyFreeEnrollments("u1");
    expect(rows).toEqual([
      {
        id: "en1",
        courseId: "c1",
        course: {
          id: "c1",
          slug: "git-daily",
          title: "Git روزانه",
          coverAsset: null,
          offerKind: CourseOfferKind.FREE,
        },
        enrolledAt: "2026-11-17T12:00:00.000Z",
      },
    ]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: "u1",
          revokedAt: null,
          course: {
            offerKind: CourseOfferKind.FREE,
            publicationStatus: CoursePublicationStatus.PUBLISHED,
          },
        },
      }),
    );
  });

  it("listMyAccess exposes freeEnrollments alongside SpotPlayer licenses", async () => {
    const prisma = {
      enrollment: {
        findMany: vi.fn(async () => [
          {
            id: "en1",
            courseId: "c1",
            createdAt: new Date("2026-11-17T12:00:00.000Z"),
            course: {
              id: "c1",
              slug: "linux-intro",
              title: "لینوکس",
              coverAsset: null,
              offerKind: CourseOfferKind.FREE,
            },
          },
        ]),
      },
      spotPlayerLicense: { findMany: vi.fn(async () => []) },
      spotPlayerSetting: {
        findUnique: vi.fn(async () => ({
          id: "default",
          technicalEnabled: false,
          testMode: true,
          credentialsStatus: "MISSING",
          apiKeyEncrypted: null,
          licenseEndpoint: "https://panel.spotplayer.ir/license/edit/",
        })),
      },
    };
    const svc = new SpotPlayerService(
      prisma as never,
      entitlementForPrisma(prisma),
    );
    const access = await svc.listMyAccess("u1");
    expect(access.items).toEqual([]);
    expect(access.freeEnrollments).toHaveLength(1);
    expect(access.freeEnrollments[0]?.course?.slug).toBe("linux-intro");
  });
});
