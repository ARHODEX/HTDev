import { REFUND_LICENSE_REVIEW } from "@zharfa/database";
import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  CourseOfferKind,
  EnrollmentAccessSource,
  OrderStatus,
  Prisma,
  SpotPlayerProviderReconcileStatus,
} from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";
import {
  decideStudentCourseAccess,
  isAdminRefundRevokeV1Enabled,
  refundAccessIdempotencyKey,
  shouldRevokeAfterRefund,
} from "./course-entitlement.policy";

export type AccessSnapshot = {
  entitled: boolean;
  reason: string;
  remainingPaidOrderIds: string[];
  enrollment: {
    id: string;
    accessSource: EnrollmentAccessSource;
    accessGeneration: number;
    revokedAt: Date | null;
  } | null;
  spotPlayer: {
    id: string;
    status: string;
    localRevokedAt: Date | null;
    accessGeneration: number;
    providerReconcileStatus: SpotPlayerProviderReconcileStatus;
  } | null;
};

@Injectable()
export class CourseEntitlementService {
  private readonly logger = new Logger(CourseEntitlementService.name);

  constructor(private readonly prisma: PrismaService) {}

  async assertStudentEntitled(
    userId: string,
    course: { id: string; offerKind: CourseOfferKind },
    opts?: { previewOnly?: boolean },
  ): Promise<void> {
    if (opts?.previewOnly) return;

    const snap = await this.evaluateAccess(userId, course.id, course.offerKind);
    if (!snap.entitled) {
      if (course.offerKind === CourseOfferKind.FREE) {
        throw new ForbiddenException(
          "ابتدا ثبت‌نام رایگان دوره را انجام دهید.",
        );
      }
      throw new ForbiddenException("دسترسی به پخش این دوره را ندارید.");
    }
  }

  async evaluateAccess(
    userId: string,
    courseId: string,
    offerKind?: CourseOfferKind,
  ): Promise<AccessSnapshot> {
    const course =
      offerKind != null
        ? { id: courseId, offerKind }
        : await this.prisma.course.findUnique({
            where: { id: courseId },
            select: { id: true, offerKind: true },
          });
    if (!course) throw new NotFoundException("دوره یافت نشد.");

    const [paidOrders, enrollment, license] = await Promise.all([
      this.prisma.order.findMany({
        where: { userId, courseId, status: OrderStatus.PAID },
        select: { id: true },
        orderBy: { paidAt: "desc" },
      }),
      this.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
      }),
      this.prisma.spotPlayerLicense.findUnique({
        where: { userId_courseId: { userId, courseId } },
      }),
    ]);

    const decision = decideStudentCourseAccess({
      offerKind: course.offerKind,
      hasPaidOrder: paidOrders.length > 0,
      enrollment: enrollment
        ? {
            revokedAt: enrollment.revokedAt,
            accessSource: enrollment.accessSource,
          }
        : null,
    });

    return {
      entitled: decision.entitled,
      reason: decision.reason,
      remainingPaidOrderIds: paidOrders.map((o) => o.id),
      enrollment: enrollment
        ? {
            id: enrollment.id,
            accessSource: enrollment.accessSource,
            accessGeneration: enrollment.accessGeneration,
            revokedAt: enrollment.revokedAt,
          }
        : null,
      spotPlayer: license
        ? {
            id: license.id,
            status: license.status,
            localRevokedAt: license.localRevokedAt,
            accessGeneration: license.accessGeneration,
            providerReconcileStatus: license.providerReconcileStatus,
          }
        : null,
    };
  }

  /**
   * Activate / restore enrollment for a verified paid order (checkout or admin confirm).
   */
  async activatePaidEnrollment(
    tx: Prisma.TransactionClient,
    input: { userId: string; courseId: string; orderId: string },
  ) {
    const existing = await tx.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId: input.userId,
          courseId: input.courseId,
        },
      },
    });
    const nextGen = existing
      ? existing.revokedAt
        ? existing.accessGeneration + 1
        : existing.accessGeneration
      : 1;

    await tx.enrollment.upsert({
      where: {
        userId_courseId: {
          userId: input.userId,
          courseId: input.courseId,
        },
      },
      create: {
        userId: input.userId,
        courseId: input.courseId,
        accessSource: EnrollmentAccessSource.PAID_ORDER,
        sourceOrderId: input.orderId,
        accessGeneration: 1,
      },
      update: {
        accessSource: EnrollmentAccessSource.PAID_ORDER,
        sourceOrderId: input.orderId,
        accessGeneration: nextGen,
        revokedAt: null,
        revokeReason: null,
        revokedByOrderId: null,
      },
    });

    const lic = await tx.spotPlayerLicense.findUnique({
      where: {
        userId_courseId: {
          userId: input.userId,
          courseId: input.courseId,
        },
      },
    });
    if (lic) {
      const licGen = lic.localRevokedAt
        ? lic.accessGeneration + 1
        : lic.accessGeneration;
      await tx.spotPlayerLicense.update({
        where: { id: lic.id },
        data: {
          orderId: input.orderId,
          accessGeneration: licGen,
          localRevokedAt: null,
          providerReconcileStatus: SpotPlayerProviderReconcileStatus.NOT_REQUIRED,
          providerReconcileNote: null,
          providerReconcileAt: null,
          providerReconcileByUserId: null,
        },
      });
    }
  }

  async activateFreeEnrollment(
    tx: Prisma.TransactionClient,
    input: { userId: string; courseId: string },
  ) {
    await tx.enrollment.upsert({
      where: {
        userId_courseId: {
          userId: input.userId,
          courseId: input.courseId,
        },
      },
      create: {
        userId: input.userId,
        courseId: input.courseId,
        accessSource: EnrollmentAccessSource.FREE_COURSE,
      },
      update: {
        accessSource: EnrollmentAccessSource.FREE_COURSE,
        revokedAt: null,
        revokeReason: null,
        revokedByOrderId: null,
      },
    });
  }

  /**
   * Idempotent internal revocation after admin PAID→REFUNDED.
   * Does not call payment gateway or SpotPlayer provider APIs.
   */
  async applyRefundAccessRevocation(input: {
    orderId: string;
    actorId: string;
  }, transaction?: Prisma.TransactionClient): Promise<{
    performed: boolean;
    skippedReason?: string;
    accessGeneration?: number;
    sessionsRevoked: number;
  }> {
    if (!isAdminRefundRevokeV1Enabled()) {
      return {
        performed: false,
        skippedReason: "ADMIN_REFUND_REVOKE_V1_disabled",
        sessionsRevoked: 0,
      };
    }

    const revoke = async (tx: Prisma.TransactionClient) => {
          const idempotencyKey = refundAccessIdempotencyKey(input.orderId);
          const existing = await tx.refundAccessEvent.findUnique({
            where: { idempotencyKey },
          });
          if (existing) {
            return {
              performed: false,
              skippedReason: "already_applied",
              accessGeneration:
                typeof existing.accessGeneration === "number"
                  ? existing.accessGeneration
                  : undefined,
              sessionsRevoked: 0,
            };
          }

          const order = await tx.order.findUnique({
            where: { id: input.orderId },
          });
          if (!order) throw new NotFoundException("سفارش یافت نشد.");
          if (order.status !== OrderStatus.REFUNDED) {
            return {
              performed: false,
              skippedReason: "order_not_refunded",
              sessionsRevoked: 0,
            };
          }

          const remainingPaid = await tx.order.count({
            where: {
              userId: order.userId,
              courseId: order.courseId,
              status: OrderStatus.PAID,
              NOT: { id: order.id },
            },
          });

          if (!shouldRevokeAfterRefund(remainingPaid)) {
            await tx.refundAccessEvent.create({
              data: {
                orderId: order.id,
                userId: order.userId,
                courseId: order.courseId,
                idempotencyKey,
                action: "SKIPPED_OTHER_PAID",
                summary:
                  "Refund recorded; another PAID order keeps entitlement intact.",
                metadata: { remainingPaid, actorId: input.actorId },
              },
            });
            return {
              performed: false,
              skippedReason: "other_paid_order_remains",
              sessionsRevoked: 0,
            };
          }

          const enrollment = await tx.enrollment.findUnique({
            where: {
              userId_courseId: {
                userId: order.userId,
                courseId: order.courseId,
              },
            },
          });

          // Independent grants survive even with zero PAID orders.
          if (
            enrollment &&
            !enrollment.revokedAt &&
            (enrollment.accessSource === EnrollmentAccessSource.MANUAL ||
              enrollment.accessSource === EnrollmentAccessSource.FREE_COURSE)
          ) {
            await tx.refundAccessEvent.create({
              data: {
                orderId: order.id,
                userId: order.userId,
                courseId: order.courseId,
                idempotencyKey,
                action: "SKIPPED_INDEPENDENT_GRANT",
                summary: `Independent enrollment (${enrollment.accessSource}) preserved.`,
                accessGeneration: enrollment.accessGeneration,
                metadata: { actorId: input.actorId },
              },
            });
            return {
              performed: false,
              skippedReason: "independent_grant",
              accessGeneration: enrollment.accessGeneration,
              sessionsRevoked: 0,
            };
          }

          const genAtRevoke = enrollment?.accessGeneration ?? 1;

            if (enrollment && !enrollment.revokedAt) {
              await tx.enrollment.update({
                where: { id: enrollment.id },
                data: {
                  revokedAt: new Date(),
                  revokeReason: "order_refunded",
                  revokedByOrderId: order.id,
                },
              });
            }

            const lic = await tx.spotPlayerLicense.findUnique({
              where: {
                userId_courseId: {
                  userId: order.userId,
                  courseId: order.courseId,
                },
              },
            });
            if (lic && lic.accessGeneration === genAtRevoke) {
              await tx.spotPlayerLicense.update({
                where: { id: lic.id },
                data: {
                  localRevokedAt: new Date(),
                  lastError: REFUND_LICENSE_REVIEW,
                  status: "FAILED",
                  providerReconcileStatus:
                    SpotPlayerProviderReconcileStatus.PROVIDER_REVOKE_REQUIRED,
                  providerReconcileNote:
                    "Local access revoked after admin refund. Provider-side revoke not automated — manual reconciliation required.",
                  providerReconcileAt: new Date(),
                },
              });
            } else if (lic && lic.accessGeneration !== genAtRevoke) {
              this.logger.warn(
                `Skip SpotPlayer local revoke for ${lic.id}: generation mismatch (job=${genAtRevoke} live=${lic.accessGeneration})`,
              );
            }

            const sessions = await tx.playbackSession.updateMany({
              where: {
                userId: order.userId,
                courseId: order.courseId,
                status: "ACTIVE",
              },
              data: {
                status: "REVOKED",
                revokedAt: new Date(),
              },
            });

            await tx.refundAccessEvent.create({
              data: {
                orderId: order.id,
                userId: order.userId,
                courseId: order.courseId,
                idempotencyKey,
                action: "REVOKED",
                accessGeneration: genAtRevoke,
                summary:
                  "Internal entitlement revoked after admin refund; SpotPlayer provider reconcile required.",
                metadata: {
                  actorId: input.actorId,
                  sessionsRevoked: sessions.count,
                  enrollmentId: enrollment?.id ?? null,
                },
              },
            });

            return {
              performed: true,
              accessGeneration: genAtRevoke,
              sessionsRevoked: sessions.count,
            };
    };
    if (transaction) return revoke(transaction);
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.prisma.$transaction(revoke, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5000,
          timeout: 10000,
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2034" &&
          attempt < 3
        ) {
          await new Promise((resolve) =>
            setTimeout(resolve, 50 * (attempt + 1)),
          );
          continue;
        }

        throw error;
      }
    }
  }

  async markSpotPlayerManualReconcile(input: {
    licenseId: string;
    actorId: string;
    note: string;
    confirmed: boolean;
  }) {
    const lic = await this.prisma.spotPlayerLicense.findUnique({
      where: { id: input.licenseId },
    });
    if (!lic) throw new NotFoundException("لایسنس اسپات‌پلیر یافت نشد.");

    return this.prisma.spotPlayerLicense.update({
      where: { id: input.licenseId },
      data: {
        providerReconcileStatus: input.confirmed
          ? SpotPlayerProviderReconcileStatus.PROVIDER_REVOKE_MANUAL_VERIFIED
          : SpotPlayerProviderReconcileStatus.PROVIDER_REVOKE_FAILED,
        providerReconcileNote: input.note.slice(0, 2000),
        providerReconcileAt: new Date(),
        providerReconcileByUserId: input.actorId,
      },
      select: {
        id: true,
        providerReconcileStatus: true,
        providerReconcileNote: true,
        providerReconcileAt: true,
        localRevokedAt: true,
        accessGeneration: true,
      },
    });
  }
}
