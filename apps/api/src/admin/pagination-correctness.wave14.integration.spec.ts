/**
 * Wave 14 — dataset correctness beyond the former 500-record caps.
 * Opt-in: WAVE14_PERF_INTEGRATION=1 and DATABASE_URL → zharfa_wave14_test.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  CouponDiscountType,
  CourseOfferKind,
  CoursePublicationStatus,
  OrderStatus,
  PrismaClient,
  UserRole,
} from "@zharfa/database";
import { AdminService } from "./admin.service";

const url = process.env.DATABASE_URL ?? "";
const run =
  process.env.WAVE14_PERF_INTEGRATION === "1" &&
  /zharfa_wave14_test/.test(url);

describe.skipIf(!run)("Wave 14 pagination & spend-sort correctness (>500)", () => {
  const prisma = new PrismaClient();
  const admin = new AdminService(
    prisma as never,
    { record: async () => ({}) } as never,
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

  const prefix = `w14pc_${Date.now().toString(36)}_`;
  const userIds: string[] = [];
  const categoryIds: string[] = [];
  const couponIds: string[] = [];
  const pathIds: string[] = [];
  let courseId = "";
  let ownerId = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        username: `${prefix}owner`,
        usernameNormalized: `${prefix}owner`,
        displayName: "W14 Owner",
        role: UserRole.OWNER,
        email: `${prefix}owner@example.com`,
      },
    });
    ownerId = owner.id;

    const course = await prisma.course.create({
      data: {
        slug: `${prefix}course`,
        title: "W14 Course",
        summary: "perf",
        priceToman: 10_000,
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        publishedAt: new Date(),
      },
    });
    courseId = course.id;

    const users = [];
    for (let i = 0; i < 520; i += 1) {
      const uname = `${prefix}u${String(i).padStart(4, "0")}`;
      users.push({
        username: uname,
        usernameNormalized: uname,
        displayName: `W14 User ${i}`,
        role: UserRole.STUDENT,
        email: `${prefix}u${i}@example.com`,
      });
    }
    await prisma.user.createMany({ data: users });
    const createdUsers = await prisma.user.findMany({
      where: { username: { startsWith: `${prefix}u` } },
      orderBy: { username: "asc" },
      select: { id: true },
    });
    userIds.push(...createdUsers.map((u) => u.id));

    for (let i = 0; i < createdUsers.length; i += 100) {
      const slice = createdUsers.slice(i, i + 100);
      await prisma.order.createMany({
        data: slice.map((u, j) => {
          const idx = i + j;
          return {
            userId: u.id,
            courseId,
            listPriceToman: (520 - idx) * 1000,
            amountToman: (520 - idx) * 1000,
            status: OrderStatus.PAID,
            paidAt: new Date(),
          };
        }),
      });
    }

    await prisma.category.createMany({
      data: Array.from({ length: 520 }, (_, i) => ({
        slug: `${prefix}cat${String(i).padStart(4, "0")}`,
        title: `W14 Cat ${i}`,
        sortOrder: i,
      })),
    });
    categoryIds.push(
      ...(
        await prisma.category.findMany({
          where: { slug: { startsWith: `${prefix}cat` } },
          select: { id: true },
        })
      ).map((c) => c.id),
    );

    await prisma.coupon.createMany({
      data: Array.from({ length: 520 }, (_, i) => {
        const code = `${prefix}C${String(i).padStart(4, "0")}`;
        return {
          code,
          codeNormalized: code.toUpperCase(),
          discountType: CouponDiscountType.PERCENT,
          percentOff: 10,
          active: true,
          redemptionCount: 0,
        };
      }),
    });
    couponIds.push(
      ...(
        await prisma.coupon.findMany({
          where: { code: { startsWith: `${prefix}C` } },
          select: { id: true },
        })
      ).map((c) => c.id),
    );

    await prisma.learningPath.createMany({
      data: Array.from({ length: 520 }, (_, i) => ({
        slug: `${prefix}path${String(i).padStart(4, "0")}`,
        title: `W14 Path ${i}`,
        published: false,
        sortOrder: i,
      })),
    });
    pathIds.push(
      ...(
        await prisma.learningPath.findMany({
          where: { slug: { startsWith: `${prefix}path` } },
          select: { id: true },
        })
      ).map((p) => p.id),
    );
  }, 180_000);

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { courseId } }).catch(() => undefined);
    await prisma.course.delete({ where: { id: courseId } }).catch(() => undefined);
    if (categoryIds.length) {
      await prisma.category.deleteMany({ where: { id: { in: categoryIds } } });
    }
    if (couponIds.length) {
      await prisma.coupon.deleteMany({ where: { id: { in: couponIds } } });
    }
    if (pathIds.length) {
      await prisma.learningPath.deleteMany({ where: { id: { in: pathIds } } });
    }
    await prisma.user.deleteMany({
      where: { id: { in: [...userIds, ownerId] } },
    });
    await prisma.$disconnect();
  });

  it("sorts customers by totalSpendToman across >500 rows without silent truncation", async () => {
    const page1 = await admin.listCustomers({
      q: prefix,
      page: 1,
      pageSize: 20,
      sortBy: "totalSpendToman",
      sortDir: "desc",
    });
    expect(page1.total).toBeGreaterThanOrEqual(520);
    expect(page1.items.length).toBe(20);
    expect(page1.items[0]!.totalSpendToman).toBe(520_000);
    expect(page1.items[0]!.username).toBe(`${prefix}u0000`);
    for (let i = 1; i < page1.items.length; i += 1) {
      expect(page1.items[i - 1]!.totalSpendToman).toBeGreaterThanOrEqual(
        page1.items[i]!.totalSpendToman,
      );
    }

    const page27 = await admin.listCustomers({
      q: prefix,
      page: 27,
      pageSize: 20,
      sortBy: "totalSpendToman",
      sortDir: "desc",
    });
    expect(page27.items.length).toBeGreaterThan(0);
    expect(page27.total).toBe(page1.total);
  });

  it("paginates categories with correct total beyond 500", async () => {
    const page = await admin.listCategories({
      q: `${prefix}cat`,
      page: 1,
      pageSize: 50,
    });
    expect(page.total).toBeGreaterThanOrEqual(520);
    expect(page.items.length).toBe(50);
    expect(page.totalPages).toBeGreaterThanOrEqual(11);

    const deep = await admin.listCategories({
      q: `${prefix}cat`,
      page: 11,
      pageSize: 50,
    });
    expect(deep.items.length).toBeGreaterThan(0);
    expect(deep.total).toBe(page.total);
  });

  it("paginates coupons with correct total beyond 500", async () => {
    const page = await admin.listCoupons({
      q: `${prefix}C`,
      page: 1,
      pageSize: 100,
    });
    expect(page.total).toBeGreaterThanOrEqual(520);
    expect(page.items.length).toBe(100);
  });

  it("paginates learning paths with correct total beyond 500", async () => {
    const page = await admin.listLearningPaths({
      q: `${prefix}path`,
      page: 6,
      pageSize: 100,
    });
    expect(page.total).toBeGreaterThanOrEqual(520);
    expect(page.items.length).toBeGreaterThan(0);
  });
});
