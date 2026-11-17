/**
 * Wave 2 Course Operations — isolated DB only.
 * Run:
 *   dotenv -e .env.wave2-test.local -- pnpm --filter @zharfa/api exec vitest run src/admin/admin-course-list.integration.spec.ts
 */
import {
  CourseOfferKind,
  CoursePublicationStatus,
  UserRole,
} from "@zharfa/database";
import { BadRequestException } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AuditService } from "./audit.service";
import { AdminService } from "./admin.service";
import { PrismaService } from "../prisma/prisma.service";

const databaseUrl = process.env.DATABASE_URL ?? "";
const isolated = /zharfa_wave2_test/.test(databaseUrl);
const describeIsolated = isolated ? describe : describe.skip;

describeIsolated("Wave 2 admin course list + CRUD (isolated DB)", () => {
  const prisma = new PrismaService();
  const audit = new AuditService(prisma);
  const admin = new AdminService(
    prisma,
    audit,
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
      activatePaidEnrollment: async () => undefined,
      applyRefundAccessRevocation: async () => ({
        performed: false,
        sessionsRevoked: 0,
      }),
    } as never,
    { sendSms: async () => undefined } as never,
  );
  let actorId = "";
  const slugPrefix = `w2t-${Date.now().toString(36)}`;
  const createdIds: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();
    const handle = `w2_${Date.now().toString(36)}`;
    const actor = await prisma.user.create({
      data: {
        username: handle,
        usernameNormalized: handle.toLowerCase(),
        email: `${handle}@wave2.test`,
        displayName: "Wave2 Test Owner",
        role: UserRole.OWNER,
      },
    });
    actorId = actor.id;
  });

  afterAll(async () => {
    for (const id of createdIds.reverse()) {
      await prisma.lesson.deleteMany({ where: { courseId: id } });
      await prisma.curriculumModule.deleteMany({ where: { courseId: id } });
      await prisma.course.deleteMany({ where: { id } });
    }
    if (actorId) {
      await prisma.activityLog.deleteMany({ where: { actorId } });
      await prisma.user.deleteMany({ where: { id: actorId } });
    }
    await prisma.$disconnect();
  });

  function track(id: string) {
    createdIds.push(id);
    return id;
  }

  it("rejects FREE with non-zero price and PAID with zero price", async () => {
    await expect(
      admin.upsertCourse(actorId, {
        slug: `${slugPrefix}-bad-free`,
        title: "Bad Free",
        publicationStatus: CoursePublicationStatus.DRAFT,
        offerKind: CourseOfferKind.FREE,
        priceToman: 1000,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      admin.upsertCourse(actorId, {
        slug: `${slugPrefix}-bad-paid`,
        title: "Bad Paid",
        publicationStatus: CoursePublicationStatus.DRAFT,
        offerKind: CourseOfferKind.PAID,
        priceToman: 0,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("creates, lists with filters/sort/pagination, updates, curriculum, deletes", async () => {
    const free = await admin.upsertCourse(actorId, {
      slug: `${slugPrefix}-free`,
      title: "Wave2 Free Alpha",
      summary: "disposable free",
      publicationStatus: CoursePublicationStatus.PUBLISHED,
      offerKind: CourseOfferKind.FREE,
      priceToman: 0,
      seoTitle: "SEO Free",
      seoDescription: "SEO free desc",
      instructorName: "Wave2 Instructor",
      showInstructor: true,
      sortOrder: 10,
    });
    track(free.id);

    const paid = await admin.upsertCourse(actorId, {
      slug: `${slugPrefix}-paid`,
      title: "Wave2 Paid Beta",
      publicationStatus: CoursePublicationStatus.DRAFT,
      offerKind: CourseOfferKind.PAID,
      priceToman: 250_000,
      sortOrder: 20,
    });
    track(paid.id);

    const other = await admin.upsertCourse(actorId, {
      slug: `${slugPrefix}-other`,
      title: "Wave2 Other Gamma",
      publicationStatus: CoursePublicationStatus.PUBLISHED,
      offerKind: CourseOfferKind.FREE,
      priceToman: 0,
      sortOrder: 5,
    });
    track(other.id);

    const byQ = await admin.listCourses({ q: "Free Alpha", pageSize: 10 });
    expect(byQ.total).toBe(1);
    expect(byQ.items[0]?.id).toBe(free.id);
    expect(byQ.items[0]?.instructorName).toBe("Wave2 Instructor");

    const byPub = await admin.listCourses({
      publicationStatus: CoursePublicationStatus.DRAFT,
      q: slugPrefix,
    });
    expect(byPub.items.map((i) => i.id)).toEqual([paid.id]);

    const byOffer = await admin.listCourses({
      offerKind: CourseOfferKind.FREE,
      q: slugPrefix,
      sortBy: "title",
      sortDir: "asc",
    });
    expect(byOffer.items.map((i) => i.slug)).toEqual([
      `${slugPrefix}-free`,
      `${slugPrefix}-other`,
    ]);

    const page1 = await admin.listCourses({
      q: slugPrefix,
      page: 1,
      pageSize: 2,
      sortBy: "sortOrder",
      sortDir: "asc",
    });
    expect(page1.total).toBe(3);
    expect(page1.totalPages).toBe(2);
    expect(page1.items).toHaveLength(2);
    expect(page1.items.map((i) => i.sortOrder)).toEqual([5, 10]);

    const page2 = await admin.listCourses({
      q: slugPrefix,
      page: 2,
      pageSize: 2,
      sortBy: "sortOrder",
      sortDir: "asc",
    });
    expect(page2.items).toHaveLength(1);
    expect(page2.items[0]?.id).toBe(paid.id);

    const updated = await admin.upsertCourse(
      actorId,
      {
        slug: `${slugPrefix}-paid`,
        title: "Wave2 Paid Beta Updated",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        priceToman: 275_000,
        seoTitle: "SEO Paid",
      },
      paid.id,
      [
        "slug",
        "title",
        "publicationStatus",
        "offerKind",
        "priceToman",
        "seoTitle",
      ],
    );
    expect(updated.title).toBe("Wave2 Paid Beta Updated");
    const paidRow = await prisma.course.findUniqueOrThrow({
      where: { id: paid.id },
    });
    expect(Number(paidRow.priceToman)).toBe(275_000);
    expect(paidRow.publicationStatus).toBe(CoursePublicationStatus.PUBLISHED);
    expect(paidRow.seoTitle).toBe("SEO Paid");

    const mod = await admin.upsertModule(actorId, free.id, {
      title: "Chapter 1",
      summary: "intro",
      sortOrder: 0,
    });
    const lesson = await admin.upsertLesson(actorId, free.id, {
      moduleId: mod.id,
      title: "Lesson 1",
      summary: "first",
      sortOrder: 0,
      isPreview: true,
    });
    const lessonRow = await prisma.lesson.findUniqueOrThrow({
      where: { id: lesson.id },
    });
    expect(lessonRow.title).toBe("Lesson 1");
    expect(lessonRow.moduleId).toBe(mod.id);

    const deleted = await admin.deleteCourse(actorId, other.id);
    expect(deleted).toEqual({ ok: true });
    expect(await prisma.course.findUnique({ where: { id: other.id } })).toBeNull();
    createdIds.splice(createdIds.indexOf(other.id), 1);
  });

  it("defaults sort to updatedAt desc when sortBy omitted", async () => {
    const listed = await admin.listCourses({ q: slugPrefix, pageSize: 50 });
    const times = listed.items.map((i) => Date.parse(i.updatedAt));
    for (let i = 1; i < times.length; i += 1) {
      expect(times[i - 1]! >= times[i]!).toBe(true);
    }
  });
});

describe("Wave 2 isolated DB gate", () => {
  it("documents skip when DATABASE_URL is not zharfa_wave2_test", () => {
    if (!isolated) {
      expect(databaseUrl.includes("zharfa_wave2_test")).toBe(false);
    } else {
      expect(isolated).toBe(true);
    }
  });
});
