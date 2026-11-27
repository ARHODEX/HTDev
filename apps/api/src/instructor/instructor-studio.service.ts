import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { encryptSecret, last4 } from "../spotplayer/credential-crypto";
import { PrismaService } from "../prisma/prisma.service";
import { InstructorFinanceService } from "./instructor-finance.service";

@Injectable()
export class InstructorStudioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly finance: InstructorFinanceService,
  ) {}

  async overview(instructorProfileId: string): Promise<{
    profile: unknown;
    wallet: unknown;
    courseCount: number;
    pendingLessons: number;
    openTickets: number;
    recentLedger: unknown[];
  }> {
    const [profile, wallet, courseCount, pendingLessons, openTickets, recentLedger] =
      await Promise.all([
        this.prisma.instructorProfile.findUniqueOrThrow({
          where: { id: instructorProfileId },
          select: { publicName: true, commissionBps: true, status: true },
        }),
        this.finance.ensureWallet(instructorProfileId),
        this.prisma.courseInstructor.count({
          where: { instructorProfileId },
        }),
        this.prisma.lesson.count({
          where: {
            submittedByProfileId: instructorProfileId,
            reviewStatus: { in: ["SUBMITTED", "UNDER_REVIEW"] },
          },
        }),
        this.prisma.ticket.count({
          where: {
            status: { in: ["OPEN", "IN_PROGRESS", "WAITING_FOR_USER"] },
            course: {
              instructorAssignments: { some: { instructorProfileId } },
            },
          },
        }),
        this.prisma.instructorLedgerEntry.findMany({
          where: { instructorProfileId },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
      ]);

    return {
      profile,
      wallet,
      courseCount,
      pendingLessons,
      openTickets,
      recentLedger,
    };
  }

  async myCourses(instructorProfileId: string) {
    const rows = await this.prisma.courseInstructor.findMany({
      where: { instructorProfileId },
      include: {
        course: {
          select: {
            id: true,
            slug: true,
            title: true,
            coverAsset: true,
            publicationStatus: true,
            offerKind: true,
            lessonCount: true,
            _count: {
              select: {
                enrollments: true,
                tickets: true,
                orders: true,
              },
            },
          },
        },
      },
      orderBy: { assignedAt: "desc" },
    });
    return { items: rows };
  }

  async wallet(instructorProfileId: string): Promise<{
    wallet: unknown;
    ledger: unknown[];
    settings: unknown;
  }> {
    const wallet = await this.finance.ensureWallet(instructorProfileId);
    const ledger = await this.prisma.instructorLedgerEntry.findMany({
      where: { instructorProfileId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    const settings = await this.finance.ensureFinanceSettings();
    return { wallet, ledger, settings };
  }

  async assertCourseAccess(instructorProfileId: string, courseId: string) {
    const row = await this.prisma.courseInstructor.findUnique({
      where: {
        courseId_instructorProfileId: { courseId, instructorProfileId },
      },
    });
    if (!row) throw new ForbiddenException();
    return row;
  }

  async courseCurriculum(
    instructorProfileId: string,
    courseId: string,
  ): Promise<unknown> {
    await this.assertCourseAccess(instructorProfileId, courseId);
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        lessons: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, title: true, reviewStatus: true, submittedByProfileId: true } },
        modules: {
          orderBy: { sortOrder: "asc" },
          include: {
            lessons: { orderBy: { sortOrder: "asc" } },
          },
        },
      },
    });
    if (!course) throw new NotFoundException();
    const { lessons, ...curriculum } = course;
    return { ...curriculum, draftEditor: lessons.map(lesson => ({
      id: lesson.id, title: lesson.title,
      canEdit: lesson.submittedByProfileId === instructorProfileId &&
        (lesson.reviewStatus === "DRAFT" || lesson.reviewStatus === "REJECTED"),
    })) };
  }

  async listBankAccounts(instructorProfileId: string) {
    const rows = await this.prisma.instructorBankAccount.findMany({
      where: { instructorProfileId },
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
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
    return { items: rows };
  }

  async upsertBankAccount(
    instructorProfileId: string,
    input: {
      bankName: string;
      accountHolderName: string;
      cardNumber?: string | null;
      iban?: string | null;
      isDefault?: boolean;
    },
  ) {
    const bankName = input.bankName.trim();
    const accountHolderName = input.accountHolderName.trim();
    if (bankName.length < 2 || accountHolderName.length < 2) {
      throw new BadRequestException("نام بانک و صاحب حساب الزامی است.");
    }
    const card = input.cardNumber?.replace(/\s+/g, "") ?? "";
    const iban = input.iban?.replace(/\s+/g, "").toUpperCase() ?? "";
    if (!card && !iban) {
      throw new BadRequestException("حداقل شماره کارت یا شبا لازم است.");
    }
    if (card && !/^\d{16}$/.test(card)) {
      throw new BadRequestException("شماره کارت باید ۱۶ رقم باشد.");
    }
    if (iban && !/^IR\d{24}$/.test(iban)) {
      throw new BadRequestException("شبا باید با IR و ۲۴ رقم باشد.");
    }

    return this.prisma.$transaction(async (db) => {
      if (input.isDefault !== false) {
        await db.instructorBankAccount.updateMany({
          where: { instructorProfileId },
          data: { isDefault: false },
        });
      }
      return db.instructorBankAccount.create({
        data: {
          instructorProfileId,
          bankName,
          accountHolderName,
          cardNumberEncrypted: card ? encryptSecret(card) : null,
          cardLast4: card ? last4(card) : null,
          ibanEncrypted: iban ? encryptSecret(iban) : null,
          ibanLast4: iban ? last4(iban) : null,
          isDefault: input.isDefault !== false,
        },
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
      });
    });
  }
}
