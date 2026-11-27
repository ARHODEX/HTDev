import { entitlementForPrisma } from "../entitlement/test-entitlement";
import { describe, expect, it, vi } from "vitest";
import { SpotPlayerService } from "./spotplayer.service";

describe("free provider routing and historical preservation", () => {
  it("enrolls through DX VOD even with an enabled historical SpotPlayer mapping", async () => {
    const enrollment = vi.fn().mockResolvedValue({});
    const prisma = { $transaction: (fn: (tx: unknown)=>unknown) => fn(prisma), course: { findUnique: vi.fn().mockResolvedValue({ id: "c1", offerKind: "FREE", publicationStatus: "PUBLISHED", spotPlayerMapping: { enabled: true, spotPlayerCourseId: "legacy" } }) }, enrollment: { findUnique: vi.fn().mockResolvedValue(null), upsert: enrollment } };
    const service = new SpotPlayerService(prisma as never,entitlementForPrisma(prisma));
    expect(await service.grantFreeAccess("u1", "course")).toMatchObject({ enrollment: true, spotPlayerQueued: false, license: null });
    expect(enrollment).toHaveBeenCalledTimes(1);
    await expect(service.upsertMapping({ courseId: "c1", spotPlayerCourseId: "new", enabled: true })).rejects.toMatchObject({ status: 400 });
  });
  it("holds legacy free jobs without issuing or invalidating existing keys", async () => {
    const findUnique = vi.fn().mockResolvedValue({ id: "l1", accessSource: "FREE_COURSE", status: "QUEUED", orderId: null });
    const service = new SpotPlayerService({ spotPlayerLicense: { findUnique } } as never, entitlementForPrisma({}));
    expect(await service.processProvisioning("l1")).toMatchObject({ outcome: "legacy_free_review_required" });
    findUnique.mockResolvedValue({ id: "l1", accessSource: "FREE_COURSE", status: "SUCCEEDED", orderId: null, licenseKey: "historical-key" });
    expect(await service.processProvisioning("l1")).toMatchObject({ outcome: "already_succeeded" });
  });
});
