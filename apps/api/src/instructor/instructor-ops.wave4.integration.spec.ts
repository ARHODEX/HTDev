/**
 * Wave 4 — instructor directory + session review on isolated DB only.
 * DATABASE_URL must include zharfa_wave3_test or zharfa_wave4_test.
 */
import {
  CourseOfferKind,
  CoursePublicationStatus,
  InstructorProfileStatus,
  LessonReviewStatus,
  PrismaClient,
  UserRole,
} from "@zharfa/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { InstructorAdminService } from "./instructor-admin.service";
import { InstructorContentService } from "./instructor-content.service";

const url = process.env.DATABASE_URL ?? "";
const isolated = /zharfa_wave3_test|zharfa_wave4_test|zharfa_wave_a_test/.test(
  url,
);

const audit = {
  record: async () => ({}),
};

describe.skipIf(!isolated)("Wave 4 instructor ops (isolated DB)", () => {
  const prisma = new PrismaClient();
  const instructors = new InstructorAdminService(
    prisma as never,
    {} as never,
    audit as never,
  );
  const content = new InstructorContentService(prisma as never, audit as never);

  const prefix = `w4_${Date.now().toString(36)}_`;
  let ownerId = "";
  let instructorUserId = "";
  let profileId = "";
  let courseId = "";
  let lessonId = "";
  let lessonId2 = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        username: `${prefix}owner`,
        usernameNormalized: `${prefix}owner`,
        email: `${prefix}owner@example.com`,
        displayName: "W4 Owner",
        role: UserRole.OWNER,
      },
    });
    ownerId = owner.id;

    const instUser = await prisma.user.create({
      data: {
        username: `${prefix}inst`,
        usernameNormalized: `${prefix}inst`,
        email: `${prefix}inst@example.com`,
        phone: `09${String(Date.now()).slice(-9)}`,
        displayName: "W4 Instructor",
        role: UserRole.INSTRUCTOR,
      },
    });
    instructorUserId = instUser.id;

    const profile = await prisma.instructorProfile.create({
      data: {
        userId: instructorUserId,
        publicName: `${prefix} مدرس`,
        status: InstructorProfileStatus.ACTIVE,
        commissionBps: 9000,
      },
    });
    profileId = profile.id;
    await prisma.instructorWallet.create({
      data: { instructorProfileId: profileId },
    });

    const course = await prisma.course.create({
      data: {
        slug: `${prefix}c`,
        title: `${prefix} Course`,
        publicationStatus: CoursePublicationStatus.DRAFT,
        offerKind: CourseOfferKind.PAID,
        priceToman: 100_000,
      },
    });
    courseId = course.id;

    await instructors.assignCourse(ownerId, {
      courseId,
      instructorProfileId: profileId,
      isPrimary: true,
    });

    const lesson = await prisma.lesson.create({
      data: {
        courseId,
        title: `${prefix} Session A`,
        reviewStatus: LessonReviewStatus.SUBMITTED,
        submittedByProfileId: profileId,
        submittedAt: new Date(),
      },
    });
    lessonId = lesson.id;

    const lesson2 = await prisma.lesson.create({
      data: {
        courseId,
        title: `${prefix} Session B`,
        reviewStatus: LessonReviewStatus.SUBMITTED,
        submittedByProfileId: profileId,
        submittedAt: new Date(),
      },
    });
    lessonId2 = lesson2.id;
  });

  afterAll(async () => {
    await prisma.lesson.deleteMany({
      where: { id: { in: [lessonId, lessonId2] } },
    });
    await prisma.courseInstructor.deleteMany({ where: { courseId } });
    await prisma.instructorWallet.deleteMany({
      where: { instructorProfileId: profileId },
    });
    await prisma.instructorProfile.deleteMany({ where: { id: profileId } });
    await prisma.course.delete({ where: { id: courseId } }).catch(() => undefined);
    await prisma.user.deleteMany({
      where: { id: { in: [ownerId, instructorUserId] } },
    });
    await prisma.$disconnect();
  });

  it("lists instructors with pagination and pending review count", async () => {
    const page = await instructors.list({
      q: prefix,
      page: 1,
      pageSize: 10,
    });
    expect(page.total).toBeGreaterThanOrEqual(1);
    const row = page.items.find(
      (item) => (item as { id: string }).id === profileId,
    ) as {
      pendingReviewCount: number;
      _count: { courses: number };
    };
    expect(row).toBeTruthy();
    expect(row._count.courses).toBe(1);
    expect(row.pendingReviewCount).toBeGreaterThanOrEqual(2);
  });

  it("returns instructor workspace with courses and submitted lessons", async () => {
    const detail = (await instructors.get(profileId)) as {
      courses: unknown[];
      submittedLessons: unknown[];
      pendingReviewCount: number;
    };
    expect(detail.courses.length).toBe(1);
    expect(detail.submittedLessons.length).toBeGreaterThanOrEqual(2);
    expect(detail.pendingReviewCount).toBeGreaterThanOrEqual(2);
  });

  it("paginates review queue and exposes counts", async () => {
    const queue = await content.listReviewQueue({
      q: prefix,
      page: 1,
      pageSize: 1,
    });
    expect(queue.items.length).toBe(1);
    expect(queue.total).toBeGreaterThanOrEqual(2);
    expect(queue.totalPages).toBeGreaterThanOrEqual(2);
    expect(queue.counts.queue).toBeGreaterThanOrEqual(2);
  });

  it("approves a submitted lesson and persists PUBLISHED", async () => {
    const updated = await content.ownerReview(ownerId, lessonId, {
      decision: "approve",
    });
    expect(updated.reviewStatus).toBe(LessonReviewStatus.PUBLISHED);
    const persisted = await prisma.lesson.findUniqueOrThrow({
      where: { id: lessonId },
    });
    expect(persisted.reviewStatus).toBe(LessonReviewStatus.PUBLISHED);
    expect(persisted.reviewedByUserId).toBe(ownerId);
    expect(persisted.publishedAt).toBeTruthy();
  });

  it("rejects duplicate approval on already published lesson", async () => {
    await expect(
      content.ownerReview(ownerId, lessonId, { decision: "approve" }),
    ).rejects.toThrow(/صف بررسی/);
  });

  it("rejects with reason and blocks invalid transition", async () => {
    const rejected = await content.ownerReview(ownerId, lessonId2, {
      decision: "reject",
      reviewNote: "کیفیت ناکافی",
    });
    expect(rejected.reviewStatus).toBe(LessonReviewStatus.REJECTED);
    const persisted = await prisma.lesson.findUniqueOrThrow({
      where: { id: lessonId2 },
    });
    expect(persisted.reviewNote).toBe("کیفیت ناکافی");

    await expect(
      content.ownerReview(ownerId, lessonId2, {
        decision: "approve",
        reviewNote: "too late",
      }),
    ).rejects.toThrow(/صف بررسی/);
  });

  it("handles concurrent review decisions with conflict", async () => {
    const lesson = await prisma.lesson.create({
      data: {
        courseId,
        title: `${prefix} Concurrent`,
        reviewStatus: LessonReviewStatus.SUBMITTED,
        submittedByProfileId: profileId,
        submittedAt: new Date(),
      },
    });
    try {
      const results = await Promise.allSettled([
        content.ownerReview(ownerId, lesson.id, { decision: "approve" }),
        content.ownerReview(ownerId, lesson.id, {
          decision: "reject",
          reviewNote: "race",
        }),
      ]);
      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");
      expect(fulfilled.length).toBe(1);
      expect(rejected.length).toBe(1);
      const final = await prisma.lesson.findUniqueOrThrow({
        where: { id: lesson.id },
      });
      expect(
        final.reviewStatus === LessonReviewStatus.PUBLISHED ||
          final.reviewStatus === LessonReviewStatus.REJECTED,
      ).toBe(true);
    } finally {
      await prisma.lesson.delete({ where: { id: lesson.id } });
    }
  });

  it("does not expose private media paths in review item payload", async () => {
    const lesson = await prisma.lesson.create({
      data: {
        courseId,
        title: `${prefix} Media`,
        reviewStatus: LessonReviewStatus.SUBMITTED,
        submittedByProfileId: profileId,
        submittedAt: new Date(),
        videoAsset: "/private/secret/path.mp4",
      },
    });
    try {
      const item = await content.getReviewItem(lesson.id);
      expect(item.hasMediaReference).toBe(true);
      expect(item.previewAvailable).toBe(false);
      expect(JSON.stringify(item)).not.toContain("/private/secret");
      expect(
        (item as { videoAsset?: string }).videoAsset,
      ).toBeUndefined();
    } finally {
      await prisma.lesson.delete({ where: { id: lesson.id } });
    }
  });

  it("upserts course assignment without duplicating rows", async () => {
    await instructors.assignCourse(ownerId, {
      courseId,
      instructorProfileId: profileId,
      isPrimary: true,
    });
    const count = await prisma.courseInstructor.count({
      where: { courseId, instructorProfileId: profileId },
    });
    expect(count).toBe(1);
  });
});
