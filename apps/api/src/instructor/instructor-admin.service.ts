import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  InstructorProfileStatus,
  UserRole,
} from "@zharfa/database";
import { normalizePhone } from "../identity/normalization";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../admin/audit.service";
import { InstructorFinanceService } from "./instructor-finance.service";

@Injectable()
export class InstructorAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly finance: InstructorFinanceService,
    private readonly audit: AuditService,
  ) {}

  async list(query?: {
    q?: string;
    status?: string;
    page?: number;
    pageSize?: number;
    sortBy?: "createdAt" | "publicName" | "commissionBps";
    sortDir?: "asc" | "desc";
  }): Promise<{
    items: unknown[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  }> {
    const page = query?.page ?? 1;
    const pageSize = Math.min(query?.pageSize ?? 30, 100);
    const q = query?.q?.trim();
    const where: Record<string, unknown> = {};
    if (q) {
      where.OR = [
        { publicName: { contains: q, mode: "insensitive" } },
        { user: { phone: { contains: q } } },
        { user: { email: { contains: q, mode: "insensitive" } } },
        { user: { username: { contains: q, mode: "insensitive" } } },
      ];
    }
    if (
      query?.status &&
      Object.values(InstructorProfileStatus).includes(
        query.status as InstructorProfileStatus,
      )
    ) {
      where.status = query.status;
    }
    const sortBy = query?.sortBy ?? "createdAt";
    const sortDir = query?.sortDir ?? "desc";

    const [total, profiles] = await this.prisma.$transaction([
      this.prisma.instructorProfile.count({ where }),
      this.prisma.instructorProfile.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              phone: true,
              email: true,
              displayName: true,
              username: true,
              role: true,
            },
          },
          wallet: true,
          _count: { select: { courses: true, withdrawals: true } },
        },
        orderBy: { [sortBy]: sortDir },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    // Pending review workload per instructor (single groupBy — no N+1).
    const profileIds = profiles.map((p) => p.id);
    const pendingReviews = profileIds.length
      ? await this.prisma.lesson.groupBy({
          by: ["submittedByProfileId"],
          where: {
            submittedByProfileId: { in: profileIds },
            reviewStatus: { in: ["SUBMITTED", "UNDER_REVIEW"] },
          },
          _count: { _all: true },
        })
      : [];
    const pendingMap = new Map(
      pendingReviews.map((r) => [r.submittedByProfileId, r._count._all]),
    );

    return {
      items: profiles.map((p) => ({
        ...p,
        pendingReviewCount: pendingMap.get(p.id) ?? 0,
      })),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  /** Org-wide withdrawal inbox for settlements workspace. Manual ops only. */
  async listWithdrawals(query?: {
    status?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = query?.page ?? 1;
    const pageSize = Math.min(query?.pageSize ?? 30, 100);
    const allowed = [
      "PENDING",
      "APPROVED",
      "REJECTED",
      "PROCESSING",
      "PAID",
      "FAILED",
      "CANCELED",
    ] as const;
    const where =
      query?.status &&
      allowed.includes(query.status as (typeof allowed)[number])
        ? { status: query.status as (typeof allowed)[number] }
        : {};

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.instructorWithdrawal.count({ where }),
      this.prisma.instructorWithdrawal.findMany({
        where,
        include: {
          instructor: {
            select: {
              id: true,
              publicName: true,
              user: {
                select: {
                  id: true,
                  displayName: true,
                  email: true,
                  phone: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: rows.map((w) => ({
        id: w.id,
        status: w.status,
        amountToman: Number(w.amountToman),
        createdAt: w.createdAt.toISOString(),
        reviewedAt: w.reviewedAt?.toISOString() ?? null,
        settledAt: w.settledAt?.toISOString() ?? null,
        ownerNote: w.ownerNote,
        transferReference: w.transferReference,
        instructor: {
          id: w.instructor.id,
          publicName: w.instructor.publicName,
          user: w.instructor.user,
        },
      })),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      settlementNote:
        "Withdrawals are manual OWNER actions. No automated bank transfer is performed by DXCode.",
    };
  }

  async get(id: string): Promise<unknown> {
    const profile = await this.prisma.instructorProfile.findUnique({
      where: { id },
      include: {
        user: true,
        wallet: true,
        bankAccounts: {
          select: {
            id: true,
            bankName: true,
            accountHolderName: true,
            cardLast4: true,
            ibanLast4: true,
            verified: true,
            isDefault: true,
            createdAt: true,
          },
        },
        courses: {
          include: {
            course: {
              select: {
                id: true,
                slug: true,
                title: true,
                publicationStatus: true,
                offerKind: true,
              },
            },
          },
        },
        withdrawals: { orderBy: { createdAt: "desc" }, take: 20 },
        ledgerEntries: { orderBy: { createdAt: "desc" }, take: 50 },
        submittedLessons: {
          orderBy: { submittedAt: "desc" },
          take: 30,
          select: {
            id: true,
            title: true,
            reviewStatus: true,
            submittedAt: true,
            reviewedAt: true,
            course: { select: { id: true, slug: true, title: true } },
          },
        },
      },
    });
    if (!profile) throw new NotFoundException();
    const pendingReviewCount = await this.prisma.lesson.count({
      where: {
        submittedByProfileId: id,
        reviewStatus: { in: ["SUBMITTED", "UNDER_REVIEW"] },
      },
    });
    return { ...profile, pendingReviewCount };
  }

  /**
   * Create or link instructor by phone. Never duplicates User rows.
   * Uses existing phone OTP identity model (no separate auth).
   */
  async createOrLink(
    actorId: string,
    input: {
      phone: string;
      publicName: string;
      email?: string | null;
      displayName?: string | null;
      bio?: string | null;
      commissionBps?: number;
      publicProfileVisible?: boolean;
    },
  ): Promise<unknown> {
    const phone = normalizePhone(input.phone);
    if (!phone) {
      throw new BadRequestException("شماره موبایل معتبر نیست.");
    }
    const publicName = input.publicName.trim();
    if (publicName.length < 2) {
      throw new BadRequestException("نام عمومی مدرس الزامی است.");
    }

    const settings = await this.finance.ensureFinanceSettings();
    const commissionBps =
      input.commissionBps ?? settings.defaultInstructorCommissionBps;
    if (
      !Number.isInteger(commissionBps) ||
      commissionBps < 0 ||
      commissionBps > 10_000
    ) {
      throw new BadRequestException("commissionBps must be 0…10000");
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { phone },
      include: { instructorProfile: true },
    });

    if (existingUser?.role === UserRole.OWNER) {
      throw new ConflictException("نمی‌توان حساب مالک را به مدرس تبدیل کرد.");
    }

    if (existingUser?.instructorProfile) {
      throw new ConflictException("این شماره قبلاً پروفایل مدرس دارد.");
    }

    const emailRaw = (input.email ?? existingUser?.email ?? `${phone}@instructor.local`)
      .trim()
      .toLowerCase();
    const displayName =
      input.displayName?.trim() ||
      existingUser?.displayName ||
      publicName;
    const usernameBase = `inst_${phone.slice(-8)}`;

    const profile = await this.prisma.$transaction(async (db) => {
      let userId: string;
      if (existingUser) {
        await db.user.update({
          where: { id: existingUser.id },
          data: {
            role: UserRole.INSTRUCTOR,
            displayName,
            phoneVerifiedAt: existingUser.phoneVerifiedAt ?? new Date(),
          },
        });
        userId = existingUser.id;
      } else {
        const emailTaken = await db.user.findUnique({
          where: { email: emailRaw },
        });
        const email = emailTaken
          ? `${phone}.${Date.now()}@instructor.local`
          : emailRaw;
        let username = usernameBase;
        let n = 0;
        while (
          await db.user.findUnique({
            where: { usernameNormalized: username.toLowerCase() },
          })
        ) {
          n += 1;
          username = `${usernameBase}_${n}`;
        }
        const created = await db.user.create({
          data: {
            phone,
            email,
            username,
            usernameNormalized: username.toLowerCase(),
            displayName,
            role: UserRole.INSTRUCTOR,
            phoneVerifiedAt: new Date(),
          },
        });
        userId = created.id;
      }

      const createdProfile = await db.instructorProfile.create({
        data: {
          userId,
          publicName,
          bio: input.bio?.trim() || null,
          commissionBps,
          publicProfileVisible: Boolean(input.publicProfileVisible),
          status: InstructorProfileStatus.ACTIVE,
        },
      });
      await db.instructorWallet.create({
        data: { instructorProfileId: createdProfile.id },
      });
      return createdProfile;
    });

    await this.audit.record({
      actorId,
      action: "instructor.create",
      entityType: "InstructorProfile",
      entityId: profile.id,
      summary: `ایجاد پروفایل مدرس ${publicName}`,
      metadata: { phone, commissionBps },
    });

    return this.get(profile.id);
  }

  async updateProfile(
    actorId: string,
    id: string,
    input: {
      publicName?: string;
      bio?: string | null;
      avatarAsset?: string | null;
      publicProfileVisible?: boolean;
      status?: InstructorProfileStatus;
      commissionBps?: number;
    },
  ): Promise<unknown> {
    const existing = await this.prisma.instructorProfile.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException();

    if (input.commissionBps != null) {
      if (
        !Number.isInteger(input.commissionBps) ||
        input.commissionBps < 0 ||
        input.commissionBps > 10_000
      ) {
        throw new BadRequestException("commissionBps must be 0…10000");
      }
    }

    const updated = await this.prisma.instructorProfile.update({
      where: { id },
      data: {
        publicName: input.publicName?.trim() || undefined,
        bio: input.bio === undefined ? undefined : input.bio?.trim() || null,
        avatarAsset:
          input.avatarAsset === undefined
            ? undefined
            : input.avatarAsset?.trim() || null,
        publicProfileVisible: input.publicProfileVisible,
        status: input.status,
        commissionBps: input.commissionBps,
      },
    });

    await this.audit.record({
      actorId,
      action: "instructor.update",
      entityType: "InstructorProfile",
      entityId: id,
      summary: `به‌روزرسانی مدرس ${updated.publicName}`,
      metadata: {
        status: updated.status,
        commissionBps: updated.commissionBps,
        previousCommissionBps: existing.commissionBps,
      },
    });

    return this.get(id);
  }

  async assignCourse(
    actorId: string,
    input: {
      courseId: string;
      instructorProfileId: string;
      isPrimary?: boolean;
      syncDisplayName?: boolean;
    },
  ) {
    const [course, profile] = await Promise.all([
      this.prisma.course.findUnique({ where: { id: input.courseId } }),
      this.prisma.instructorProfile.findUnique({
        where: { id: input.instructorProfileId },
      }),
    ]);
    if (!course || !profile) throw new NotFoundException();

    const isPrimary = input.isPrimary !== false;

    const row = await this.prisma.$transaction(async (db) => {
      if (isPrimary) {
        await db.courseInstructor.updateMany({
          where: { courseId: course.id, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      const assignment = await db.courseInstructor.upsert({
        where: {
          courseId_instructorProfileId: {
            courseId: course.id,
            instructorProfileId: profile.id,
          },
        },
        create: {
          courseId: course.id,
          instructorProfileId: profile.id,
          isPrimary,
          assignedByUserId: actorId,
        },
        update: {
          isPrimary,
          assignedByUserId: actorId,
        },
      });

      if (isPrimary && input.syncDisplayName !== false) {
        await db.course.update({
          where: { id: course.id },
          data: { instructorName: profile.publicName },
        });
      }
      return assignment;
    });

    await this.audit.record({
      actorId,
      action: "instructor.assign_course",
      entityType: "CourseInstructor",
      entityId: row.id,
      summary: `اختصاص دوره ${course.slug} به ${profile.publicName}`,
      metadata: { courseId: course.id, instructorProfileId: profile.id },
    });

    return row;
  }

  async unassignCourse(
    actorId: string,
    courseId: string,
    instructorProfileId: string,
  ) {
    const existing = await this.prisma.courseInstructor.findUnique({
      where: {
        courseId_instructorProfileId: { courseId, instructorProfileId },
      },
    });
    if (!existing) throw new NotFoundException();
    await this.prisma.courseInstructor.delete({
      where: { id: existing.id },
    });
    await this.audit.record({
      actorId,
      action: "instructor.unassign_course",
      entityType: "CourseInstructor",
      entityId: existing.id,
      summary: `لغو اختصاص دوره`,
      metadata: { courseId, instructorProfileId },
    });
    return { ok: true };
  }

  listProfilesForSelect() {
    return this.prisma.instructorProfile.findMany({
      where: { status: InstructorProfileStatus.ACTIVE },
      select: { id: true, publicName: true, commissionBps: true },
      orderBy: { publicName: "asc" },
    });
  }
}
