/**
 * M-H1-3: Real Nest PlaybackSessionService + real Redis BFF credential store.
 *
 * Boundary: Nest DB transactions are real. Redis is real (REDIS_URL required).
 * BFF Route Handlers are not mounted here — credential-store ops mirror BFF durability.
 *
 * Fault injection: deliberate Redis put failures / abort omission / promote skip.
 */

import {
  CourseOfferKind,
  CoursePublicationStatus,
  LessonReviewStatus,
  PrismaClient,
  UserRole,
  VideoAssetStatus,
  VideoPlaybackProvider,
} from "@zharfa/database";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { entitlementForPrisma } from "../../entitlement/test-entitlement";
import { VodEntitlementService } from "../entitlement/vod-entitlement.service";
import { PlaybackSessionService } from "./playback-session.service";

// Cross-package: real BFF credential store (AES-GCM + Redis).
import {
  deleteCredential,
  getCredential,
  putCredential,
} from "../../../../web/lib/vod/credential-store";
import { resetVodRedisForTests } from "../../../../web/lib/vod/redis-client";
import type { VodCredentialEntry } from "../../../../web/lib/vod/credential-crypto";
import {
  decideRenewReconcile,
  stripPending,
} from "../../../../web/lib/vod/renew-reconcile";

describe("Nest+Redis renew continuity (integration)", () => {
  const prisma = new PrismaClient();
  const prefix = `p81c_${Date.now().toString(36)}_`;
  let sessions: PlaybackSessionService;
  let courseId = "";
  let lessonId = "";
  let assetId = "";
  let studentId = "";

  beforeAll(async () => {
    if (!process.env.REDIS_URL?.trim()) {
      throw new Error("REDIS_URL required for Nest+Redis continuity tests");
    }
    process.env.SESSION_SECRET =
      process.env.SESSION_SECRET || "phase81-continuity-secret";

    sessions = new PlaybackSessionService(
      prisma as never,
      new VodEntitlementService(prisma as never, entitlementForPrisma(prisma)),
    );

    await prisma.videoSecuritySetting.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        maxConcurrentSessions: 2,
        playbackTokenTtlSeconds: 120,
        watermarkEnabled: true,
        segmentDeliveryMode: "auth_request",
      },
      update: { maxConcurrentSessions: 2, playbackTokenTtlSeconds: 120 },
    });

    const student = await prisma.user.create({
      data: {
        username: `${prefix}stu`,
        usernameNormalized: `${prefix}stu`,
        email: `${prefix}stu@example.com`,
        displayName: "Cont Student",
        role: UserRole.STUDENT,
      },
    });
    studentId = student.id;

    const course = await prisma.course.create({
      data: {
        slug: `${prefix}c`,
        title: "Cont",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.FREE,
        publishedAt: new Date(),
      },
    });
    courseId = course.id;
    await prisma.enrollment.create({
      data: { userId: studentId, courseId },
    });

    const lesson = await prisma.lesson.create({
      data: {
        courseId,
        title: "L",
        reviewStatus: LessonReviewStatus.PUBLISHED,
        playbackProvider: VideoPlaybackProvider.DX_VOD,
        publishedAt: new Date(),
      },
    });
    lessonId = lesson.id;
    const asset = await prisma.videoAsset.create({
      data: {
        courseId,
        lessonId,
        status: VideoAssetStatus.APPROVED,
        masterObjectKey: `courses/${courseId}/c/source.mp4`,
        storageBackend: "local",
      },
    });
    assetId = asset.id;
    await prisma.lesson.update({
      where: { id: lessonId },
      data: { activeVideoAssetId: assetId },
    });
  }, 60_000);

  afterAll(async () => {
    await prisma.playbackSession.deleteMany({ where: { userId: studentId } });
    await prisma.lesson.update({
      where: { id: lessonId },
      data: { activeVideoAssetId: null },
    });
    await prisma.videoAsset.deleteMany({ where: { id: assetId } });
    await prisma.lesson.deleteMany({ where: { id: lessonId } });
    await prisma.enrollment.deleteMany({ where: { courseId } });
    await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.user.deleteMany({ where: { id: studentId } });
    await resetVodRedisForTests();
    await prisma.$disconnect();
  }, 60_000);

  beforeEach(async () => {
    await prisma.playbackSession.deleteMany({ where: { userId: studentId } });
    await deleteCredential(studentId, "x").catch(() => undefined);
  });

  const actor = () => ({ userId: studentId, role: UserRole.STUDENT });

  async function createBound(): Promise<{
    nest: Awaited<ReturnType<PlaybackSessionService["createSession"]>>;
    entry: VodCredentialEntry;
  }> {
    const nest = await sessions.createSession({
      actor: actor(),
      courseId,
      lessonId,
      videoAssetId: assetId,
    });
    const entry: VodCredentialEntry = {
      v: 1,
      userId: studentId,
      sessionId: nest.sessionId,
      sessionToken: nest.sessionToken,
      courseId,
      lessonId,
      videoAssetId: assetId,
      accessMode: nest.accessMode,
      expiresAt: nest.expiresAt,
      issuedAt: new Date().toISOString(),
      rotationState: "ACTIVE",
    };
    await putCredential(entry);
    return { nest, entry };
  }

  it("Redis SET failure after prepare → abort → old Nest+Redis usable", async () => {
    const { nest, entry } = await createBound();
    const prepared = await sessions.prepareRenewSession({
      actor: actor(),
      sessionId: nest.sessionId,
      sessionToken: nest.sessionToken,
    });

    // Simulate Redis SET failure: do not put pending; abort Nest pending.
    await sessions.abortRenewSession({
      userId: studentId,
      sessionId: nest.sessionId,
      rotationId: prepared.rotationId,
    });

    await sessions.validateSession({
      userId: studentId,
      sessionId: nest.sessionId,
      sessionToken: nest.sessionToken,
    });
    expect((await getCredential(studentId, nest.sessionId))?.sessionToken).toBe(
      nest.sessionToken,
    );
    void entry;
  });

  it("after Redis pending store, commit + promote; old invalid", async () => {
    const { nest, entry } = await createBound();
    const prepared = await sessions.prepareRenewSession({
      actor: actor(),
      sessionId: nest.sessionId,
      sessionToken: nest.sessionToken,
    });
    await putCredential({
      ...entry,
      rotationState: "ROTATION_PENDING",
      rotationId: prepared.rotationId,
      pendingSessionToken: prepared.sessionToken,
      pendingExpiresAt: prepared.expiresAt,
    });

    await sessions.commitRenewSession({
      actor: actor(),
      sessionId: nest.sessionId,
      rotationId: prepared.rotationId,
      sessionToken: prepared.sessionToken,
    });
    await putCredential({
      ...entry,
      sessionToken: prepared.sessionToken,
      expiresAt: prepared.expiresAt,
      issuedAt: new Date().toISOString(),
      rotationState: "ROTATION_COMMITTED",
    });

    await expect(
      sessions.validateSession({
        userId: studentId,
        sessionId: nest.sessionId,
        sessionToken: nest.sessionToken,
      }),
    ).rejects.toThrow();
    await sessions.validateSession({
      userId: studentId,
      sessionId: nest.sessionId,
      sessionToken: prepared.sessionToken,
    });
  });

  it("promote failure after commit: Redis pending plaintext recovers", async () => {
    const { nest, entry } = await createBound();
    const prepared = await sessions.prepareRenewSession({
      actor: actor(),
      sessionId: nest.sessionId,
      sessionToken: nest.sessionToken,
    });
    await putCredential({
      ...entry,
      rotationState: "ROTATION_PENDING",
      rotationId: prepared.rotationId,
      pendingSessionToken: prepared.sessionToken,
      pendingExpiresAt: prepared.expiresAt,
    });
    await sessions.commitRenewSession({
      actor: actor(),
      sessionId: nest.sessionId,
      rotationId: prepared.rotationId,
      sessionToken: prepared.sessionToken,
    });
    // Deliberately skip Redis promote — pending still in Redis.
    const stored = await getCredential(studentId, nest.sessionId);
    expect(stored?.pendingSessionToken).toBe(prepared.sessionToken);

    // Recovery: idempotent commit + validate pending + promote
    await sessions.commitRenewSession({
      actor: actor(),
      sessionId: nest.sessionId,
      rotationId: prepared.rotationId,
      sessionToken: prepared.sessionToken,
    });
    await sessions.validateSession({
      userId: studentId,
      sessionId: nest.sessionId,
      sessionToken: prepared.sessionToken,
    });
    await putCredential({
      ...stored!,
      sessionToken: prepared.sessionToken,
      expiresAt: prepared.expiresAt,
      rotationState: "ROTATION_COMMITTED",
      pendingSessionToken: undefined,
      rotationId: undefined,
    });
  });

  it("superseded Redis pending reconciles without committing stale rotation", async () => {
    const { nest, entry } = await createBound();
    const first = await sessions.prepareRenewSession({
      actor: actor(),
      sessionId: nest.sessionId,
      sessionToken: nest.sessionToken,
    });
    await putCredential({
      ...entry,
      rotationState: "ROTATION_PENDING",
      rotationId: first.rotationId,
      pendingSessionToken: first.sessionToken,
      pendingExpiresAt: first.expiresAt,
    });
    const second = await sessions.prepareRenewSession({
      actor: actor(),
      sessionId: nest.sessionId,
      sessionToken: nest.sessionToken,
    });

    const status = await sessions.getRenewRotationStatus({
      userId: studentId,
      sessionId: nest.sessionId,
    });
    const redis = await getCredential(studentId, nest.sessionId);
    const decision = decideRenewReconcile(redis!, status);
    expect(decision.action).toBe("clear_stale_and_prepare");
    expect(decision.entry.sessionToken).toBe(nest.sessionToken);

    await putCredential(stripPending(redis!));
    // Winning rotation can still commit
    await putCredential({
      ...entry,
      rotationState: "ROTATION_PENDING",
      rotationId: second.rotationId,
      pendingSessionToken: second.sessionToken,
      pendingExpiresAt: second.expiresAt,
    });
    await sessions.commitRenewSession({
      actor: actor(),
      sessionId: nest.sessionId,
      rotationId: second.rotationId,
      sessionToken: second.sessionToken,
    });
  });

  it("pending token rejected by Nest validate before commit", async () => {
    const { nest } = await createBound();
    const prepared = await sessions.prepareRenewSession({
      actor: actor(),
      sessionId: nest.sessionId,
      sessionToken: nest.sessionToken,
    });
    await expect(
      sessions.validateSession({
        userId: studentId,
        sessionId: nest.sessionId,
        sessionToken: prepared.sessionToken,
      }),
    ).rejects.toThrow();
  });
});
