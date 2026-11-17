import { describe, expect, it } from "vitest";
import { collectOwnedCourseSlugs } from "./enrollment";

describe("collectOwnedCourseSlugs", () => {
  it("includes FREE enrollments without SpotPlayer licenses", () => {
    const owned = collectOwnedCourseSlugs({
      paidOrderSlugs: [],
      spotLicenses: [],
      freeEnrollments: [
        {
          course: {
            id: "c1",
            slug: "git-daily",
            title: "Git",
            coverAsset: null,
            offerKind: "FREE",
          },
        },
      ],
    });
    expect(owned.has("git-daily")).toBe(true);
  });

  it("still includes PAID orders and SpotPlayer licenses", () => {
    const owned = collectOwnedCourseSlugs({
      paidOrderSlugs: ["paid-course"],
      spotLicenses: [
        {
          course: {
            id: "c2",
            slug: "spot-course",
            title: "Spot",
            coverAsset: null,
            offerKind: "PAID",
          },
        },
      ],
      freeEnrollments: [
        {
          course: {
            id: "c3",
            slug: "free-course",
            title: "Free",
            coverAsset: null,
            offerKind: "FREE",
          },
        },
      ],
    });
    expect([...owned].sort()).toEqual([
      "free-course",
      "paid-course",
      "spot-course",
    ]);
  });

  it("does not invent ownership when all axes are empty", () => {
    const owned = collectOwnedCourseSlugs({
      paidOrderSlugs: [],
      spotLicenses: [],
      freeEnrollments: [],
    });
    expect(owned.size).toBe(0);
  });
});
