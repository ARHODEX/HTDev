/**
 * Wave 9 — coupon get-by-id + bounded catalog lists on isolated DB.
 */
import {
  CouponDiscountType,
  PrismaClient,
  UserRole,
} from "@zharfa/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NotFoundException } from "@nestjs/common";
import { AdminService } from "./admin.service";

const url = process.env.DATABASE_URL ?? "";
const isolated =
  /zharfa_wave3_test|zharfa_wave8_test|zharfa_wave9_test|zharfa_wave_a_test|zharfa_wave14_test/.test(
    url,
  );

describe.skipIf(!isolated)("Wave 9 quality hardening (isolated DB)", () => {
  const prisma = new PrismaClient();
  const admin = new AdminService(
    prisma as never,
    {
      list: async () => ({
        items: [],
        page: 1,
        pageSize: 30,
        total: 0,
        totalPages: 1,
      }),
      record: async () => ({}),
    } as never,
    {} as never,
    {} as never,
    {
      evaluateAccess: async () => ({
        entitled: false,
        reason: "test",
        remainingPaidOrderIds: [],
        enrollment: null,
        spotPlayer: null,
      }),
    } as never,
    { sendSms: async () => undefined } as never,
  );
  const prefix = `w9_${Date.now().toString(36)}_`;
  let ownerId = "";
  let couponId = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        username: `${prefix}owner`,
        usernameNormalized: `${prefix}owner`,
        email: `${prefix}owner@example.com`,
        displayName: "W9 Owner",
        role: UserRole.OWNER,
      },
    });
    ownerId = owner.id;

    const coupon = await prisma.coupon.create({
      data: {
        code: `${prefix}SAVE`,
        codeNormalized: `${prefix}SAVE`.toUpperCase(),
        discountType: CouponDiscountType.PERCENT,
        percentOff: 10,
        active: true,
      },
    });
    couponId = coupon.id;
  });

  afterAll(async () => {
    await prisma.coupon.deleteMany({ where: { id: couponId } });
    await prisma.user.deleteMany({ where: { id: ownerId } });
    await prisma.$disconnect();
  });

  it("loads a coupon by id without listing all coupons", async () => {
    const row = await admin.getCoupon(couponId);
    expect(row.id).toBe(couponId);
    expect(row.code).toBe(`${prefix}SAVE`);
    expect(row.percentOff).toBe(10);
  });

  it("throws NotFound for unknown coupon id", async () => {
    await expect(admin.getCoupon("missing-coupon-id")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("paginates coupon / category / path list queries (Wave 14)", async () => {
    const coupons = await admin.listCoupons({ page: 1, pageSize: 50 });
    expect(Array.isArray(coupons.items)).toBe(true);
    expect(coupons.items.length).toBeLessThanOrEqual(50);
    expect(typeof coupons.total).toBe("number");

    const categories = await admin.listCategories({ page: 1, pageSize: 50 });
    expect(categories.items.length).toBeLessThanOrEqual(50);
    expect(typeof categories.total).toBe("number");

    const paths = await admin.listLearningPaths({ page: 1, pageSize: 50 });
    expect(paths.items.length).toBeLessThanOrEqual(50);
    expect(typeof paths.total).toBe("number");
  });

  it("loads category by id when present", async () => {
    const created = await prisma.category.create({
      data: {
        slug: `${prefix}cat`,
        title: "W9 Cat",
        sortOrder: 1,
      },
    });
    try {
      const row = await admin.getCategory(created.id);
      expect(row.id).toBe(created.id);
      expect(row.title).toBe("W9 Cat");
    } finally {
      await prisma.category.delete({ where: { id: created.id } });
    }
  });
});
