import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  InstructorLedgerEntryType,
  InstructorProfileStatus,
  InstructorWithdrawalStatus,
  Prisma,
  UnassignedOrderFinanceRule,
} from "@zharfa/database";
import { toDecimal } from "../catalog/pricing";
import { PrismaService } from "../prisma/prisma.service";
import { splitOrderCommission } from "./commission-math";
import { isImmediateSettlement } from "./settlement-policy";

/**
 * Instructor wallet / ledger.
 *
 * Refund note: DXCode currently marks OrderStatus.REFUNDED in admin only —
 * there is no payment-gateway reverse API. Balance changes require an explicit
 * compensating ledger entry via reverseForRefund (never status alone).
 */
@Injectable()
export class InstructorFinanceService {
  private readonly logger = new Logger(InstructorFinanceService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Idempotent settle after order becomes PAID (gateway verify or admin offline).
   * Safe to call repeatedly for the same orderId.
   */
  async creditFromPaidOrder(orderId: string): Promise<{ created: boolean }> {
    const earningKey = `earning:${orderId}`;
    const existing = await this.prisma.instructorLedgerEntry.findUnique({
      where: { idempotencyKey: earningKey },
    });
    if (existing) return { created: false };

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        transactions: {
          where: { status: "VERIFIED" },
          orderBy: { verifiedAt: "desc" },
          take: 1,
        },
      },
    });
    if (!order) throw new NotFoundException("Order not found");
    if (order.status !== "PAID") {
      throw new BadRequestException("Order is not PAID");
    }

    const assignment = await this.prisma.courseInstructor.findFirst({
      where: { courseId: order.courseId, isPrimary: true },
      include: { instructor: true },
    });

    const paymentTransactionId = order.transactions[0]?.id ?? null;
    const settings = await this.ensureFinanceSettings();

    if (!assignment || assignment.instructor.status !== InstructorProfileStatus.ACTIVE) {
      if (settings.unassignedOrderRule === UnassignedOrderFinanceRule.PLATFORM_ONLY) {
        const split = splitOrderCommission({
          orderAmountToman: order.amountToman,
          instructorCommissionBps: 0,
        });
        try {
          await this.prisma.instructorLedgerEntry.create({
            data: {
              isPlatformEntry: true,
              entryType: InstructorLedgerEntryType.PLATFORM_COMMISSION,
              amountToman: split.platformShareToman,
              orderAmountToman: split.orderAmountToman,
              currency: order.currency,
              instructorCommissionBps: 0,
              platformCommissionBps: 10_000,
              instructorShareToman: split.instructorShareToman,
              platformShareToman: split.platformShareToman,
              courseId: order.courseId,
              orderId: order.id,
              paymentTransactionId,
              idempotencyKey: `platform:${orderId}`,
              note: "Unassigned or inactive instructor — full amount to platform",
            },
          });
          return { created: true };
        } catch (error) {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
          ) {
            return { created: false };
          }
          throw error;
        }
      }
      throw new ConflictException("Unassigned order finance rule not handled");
    }

    const profile = assignment.instructor;
    const split = splitOrderCommission({
      orderAmountToman: order.amountToman,
      instructorCommissionBps: profile.commissionBps,
    });

    const settlementDays = settings.settlementDays;
    // Fail closed: pending without availableAt + settle job must not accumulate.
    if (!isImmediateSettlement(settlementDays)) {
      throw new BadRequestException(
        "settlementDays > 0 is not supported yet; keep PlatformFinanceSetting.settlementDays=0",
      );
    }
    const toAvailable = true;

    try {
      await this.prisma.$transaction(async (db) => {
        await db.instructorLedgerEntry.create({
          data: {
            instructorProfileId: profile.id,
            entryType: InstructorLedgerEntryType.EARNING,
            amountToman: split.instructorShareToman,
            orderAmountToman: split.orderAmountToman,
            currency: order.currency,
            instructorCommissionBps: split.instructorCommissionBps,
            platformCommissionBps: split.platformCommissionBps,
            instructorShareToman: split.instructorShareToman,
            platformShareToman: split.platformShareToman,
            courseId: order.courseId,
            orderId: order.id,
            paymentTransactionId,
            idempotencyKey: earningKey,
          },
        });

        await db.instructorLedgerEntry.create({
          data: {
            isPlatformEntry: true,
            entryType: InstructorLedgerEntryType.PLATFORM_COMMISSION,
            amountToman: split.platformShareToman,
            orderAmountToman: split.orderAmountToman,
            currency: order.currency,
            instructorCommissionBps: split.instructorCommissionBps,
            platformCommissionBps: split.platformCommissionBps,
            instructorShareToman: split.instructorShareToman,
            platformShareToman: split.platformShareToman,
            courseId: order.courseId,
            orderId: order.id,
            paymentTransactionId,
            idempotencyKey: `platform:${orderId}`,
          },
        });

        const wallet = await db.instructorWallet.findUniqueOrThrow({
          where: { instructorProfileId: profile.id },
        });

        await db.instructorWallet.update({
          where: {
            instructorProfileId: profile.id,
            version: wallet.version,
          },
          data: {
            lifetimeEarnedToman: {
              increment: split.instructorShareToman,
            },
            lifetimePlatformToman: {
              increment: split.platformShareToman,
            },
            availableToman: toAvailable
              ? { increment: split.instructorShareToman }
              : undefined,
            pendingToman: toAvailable
              ? undefined
              : { increment: split.instructorShareToman },
            version: { increment: 1 },
          },
        });
      });
      return { created: true };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return { created: false };
      }
      throw error;
    }
  }

  /**
   * Compensating ledger for admin-marked REFUNDED orders.
   * Does not call any payment gateway refund API (not implemented in DXCode).
   */
  async reverseForRefund(orderId: string): Promise<{ created: boolean }> {
    const refundKey = `refund:${orderId}`;
    const existing = await this.prisma.instructorLedgerEntry.findUnique({
      where: { idempotencyKey: refundKey },
    });
    if (existing) return { created: false };

    const earning = await this.prisma.instructorLedgerEntry.findUnique({
      where: { idempotencyKey: `earning:${orderId}` },
    });
    if (!earning || !earning.instructorProfileId) {
      // Platform-only sale or never credited — still mark platform reverse if needed
      const platform = await this.prisma.instructorLedgerEntry.findUnique({
        where: { idempotencyKey: `platform:${orderId}` },
      });
      if (!platform) return { created: false };
      try {
        await this.prisma.instructorLedgerEntry.create({
          data: {
            isPlatformEntry: true,
            entryType: InstructorLedgerEntryType.REFUND,
            amountToman: toDecimal(platform.amountToman).negated(),
            orderAmountToman: platform.orderAmountToman,
            currency: platform.currency,
            instructorCommissionBps: platform.instructorCommissionBps,
            platformCommissionBps: platform.platformCommissionBps,
            instructorShareToman: platform.instructorShareToman,
            platformShareToman: platform.platformShareToman,
            courseId: platform.courseId,
            orderId,
            idempotencyKey: refundKey,
            note: "Platform-only refund compensating entry (no gateway reverse)",
          },
        });
        return { created: true };
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          return { created: false };
        }
        throw error;
      }
    }

    const share = toDecimal(earning.amountToman);
    try {
      await this.prisma.$transaction(async (db) => {
        await db.instructorLedgerEntry.create({
          data: {
            instructorProfileId: earning.instructorProfileId,
            entryType: InstructorLedgerEntryType.REFUND,
            amountToman: share.negated(),
            orderAmountToman: earning.orderAmountToman,
            currency: earning.currency,
            instructorCommissionBps: earning.instructorCommissionBps,
            platformCommissionBps: earning.platformCommissionBps,
            instructorShareToman: earning.instructorShareToman,
            platformShareToman: earning.platformShareToman,
            courseId: earning.courseId,
            orderId,
            idempotencyKey: refundKey,
            note: "Refund compensating entry (admin-marked; no gateway reverse)",
          },
        });

        const wallet = await db.instructorWallet.findUniqueOrThrow({
          where: { instructorProfileId: earning.instructorProfileId! },
        });

        // Prefer reducing available; if insufficient, reduce pending then available.
        const available = toDecimal(wallet.availableToman);
        const pending = toDecimal(wallet.pendingToman);
        let fromAvailable = share;
        let fromPending = toDecimal(0);
        if (available.lessThan(share)) {
          fromAvailable = available;
          fromPending = share.minus(available);
          if (pending.lessThan(fromPending)) {
            throw new ConflictException(
              "Insufficient wallet balance to apply refund adjustment",
            );
          }
        }

        await db.instructorWallet.update({
          where: {
            instructorProfileId: earning.instructorProfileId!,
            version: wallet.version,
          },
          data: {
            availableToman: { decrement: fromAvailable },
            pendingToman: fromPending.isZero()
              ? undefined
              : { decrement: fromPending },
            lifetimeEarnedToman: { decrement: share },
            version: { increment: 1 },
          },
        });
      });
      return { created: true };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return { created: false };
      }
      throw error;
    }
  }

  /** Atomically reserve available balance for a withdrawal request. */
  async requestWithdrawal(input: {
    instructorProfileId: string;
    bankAccountId: string;
    amountToman: number | string;
    instructorNote?: string | null;
  }): Promise<unknown> {
    const amount = toDecimal(input.amountToman);
    if (amount.lte(0)) {
      throw new BadRequestException("Withdrawal amount must be positive");
    }
    const settings = await this.ensureFinanceSettings();
    if (amount.lt(settings.minWithdrawalToman)) {
      throw new BadRequestException(
        `Minimum withdrawal is ${settings.minWithdrawalToman.toString()} Toman`,
      );
    }

    return this.prisma.$transaction(async (db) => {
      const bank = await db.instructorBankAccount.findFirst({
        where: {
          id: input.bankAccountId,
          instructorProfileId: input.instructorProfileId,
        },
      });
      if (!bank) throw new NotFoundException("Bank account not found");

      const wallet = await db.instructorWallet.findUniqueOrThrow({
        where: { instructorProfileId: input.instructorProfileId },
      });
      if (toDecimal(wallet.availableToman).lt(amount)) {
        throw new ConflictException("Insufficient available balance");
      }

      const withdrawal = await db.instructorWithdrawal.create({
        data: {
          instructorProfileId: input.instructorProfileId,
          bankAccountId: bank.id,
          amountToman: amount,
          status: InstructorWithdrawalStatus.PENDING,
          instructorNote: input.instructorNote?.trim() || null,
        },
      });

      await db.instructorLedgerEntry.create({
        data: {
          instructorProfileId: input.instructorProfileId,
          entryType: InstructorLedgerEntryType.WITHDRAWAL_RESERVE,
          amountToman: amount.negated(),
          currency: "IRT",
          withdrawalId: withdrawal.id,
          idempotencyKey: `reserve:${withdrawal.id}`,
        },
      });

      await db.instructorWallet.update({
        where: {
          instructorProfileId: input.instructorProfileId,
          version: wallet.version,
        },
        data: {
          availableToman: { decrement: amount },
          reservedToman: { increment: amount },
          version: { increment: 1 },
        },
      });

      return withdrawal;
    });
  }

  async rejectWithdrawal(input: {
    withdrawalId: string;
    ownerUserId: string;
    ownerNote?: string | null;
  }): Promise<unknown> {
    return this.prisma.$transaction(async (db) => {
      const withdrawal = await db.instructorWithdrawal.findUniqueOrThrow({
        where: { id: input.withdrawalId },
      });
      if (withdrawal.status !== InstructorWithdrawalStatus.PENDING) {
        throw new ConflictException("Withdrawal is not pending");
      }
      const amount = toDecimal(withdrawal.amountToman);
      const wallet = await db.instructorWallet.findUniqueOrThrow({
        where: { instructorProfileId: withdrawal.instructorProfileId },
      });

      await db.instructorLedgerEntry.create({
        data: {
          instructorProfileId: withdrawal.instructorProfileId,
          entryType: InstructorLedgerEntryType.WITHDRAWAL_RELEASE,
          amountToman: amount,
          currency: "IRT",
          withdrawalId: withdrawal.id,
          idempotencyKey: `release:${withdrawal.id}`,
        },
      });

      await db.instructorWallet.update({
        where: {
          instructorProfileId: withdrawal.instructorProfileId,
          version: wallet.version,
        },
        data: {
          reservedToman: { decrement: amount },
          availableToman: { increment: amount },
          version: { increment: 1 },
        },
      });

      return db.instructorWithdrawal.update({
        where: { id: withdrawal.id },
        data: {
          status: InstructorWithdrawalStatus.REJECTED,
          ownerNote: input.ownerNote?.trim() || null,
          reviewedByUserId: input.ownerUserId,
          reviewedAt: new Date(),
        },
      });
    });
  }

  /** Approval only — does not mark paid or move reserved → withdrawn. */
  async approveWithdrawal(input: {
    withdrawalId: string;
    ownerUserId: string;
    ownerNote?: string | null;
  }): Promise<unknown> {
    const withdrawal = await this.prisma.instructorWithdrawal.findUniqueOrThrow({
      where: { id: input.withdrawalId },
    });
    if (withdrawal.status !== InstructorWithdrawalStatus.PENDING) {
      throw new ConflictException("Withdrawal is not pending");
    }
    return this.prisma.instructorWithdrawal.update({
      where: { id: withdrawal.id },
      data: {
        status: InstructorWithdrawalStatus.APPROVED,
        ownerNote: input.ownerNote?.trim() || null,
        reviewedByUserId: input.ownerUserId,
        reviewedAt: new Date(),
      },
    });
  }

  /** Record manual bank transfer settlement. Approve alone is not enough. */
  async markWithdrawalPaid(input: {
    withdrawalId: string;
    ownerUserId: string;
    transferReference: string;
    ownerNote?: string | null;
  }): Promise<unknown> {
    const ref = input.transferReference.trim();
    if (!ref) throw new BadRequestException("transferReference is required");

    return this.prisma.$transaction(async (db) => {
      const withdrawal = await db.instructorWithdrawal.findUniqueOrThrow({
        where: { id: input.withdrawalId },
      });
      if (
        withdrawal.status !== InstructorWithdrawalStatus.APPROVED &&
        withdrawal.status !== InstructorWithdrawalStatus.PROCESSING
      ) {
        throw new ConflictException(
          "Withdrawal must be APPROVED before marking PAID",
        );
      }
      const amount = toDecimal(withdrawal.amountToman);
      const wallet = await db.instructorWallet.findUniqueOrThrow({
        where: { instructorProfileId: withdrawal.instructorProfileId },
      });

      await db.instructorLedgerEntry.create({
        data: {
          instructorProfileId: withdrawal.instructorProfileId,
          entryType: InstructorLedgerEntryType.WITHDRAWAL_PAID,
          amountToman: amount.negated(),
          currency: "IRT",
          withdrawalId: withdrawal.id,
          idempotencyKey: `paid:${withdrawal.id}`,
          note: `Transfer ref: ${ref}`,
        },
      });

      await db.instructorWallet.update({
        where: {
          instructorProfileId: withdrawal.instructorProfileId,
          version: wallet.version,
        },
        data: {
          reservedToman: { decrement: amount },
          withdrawnToman: { increment: amount },
          version: { increment: 1 },
        },
      });

      return db.instructorWithdrawal.update({
        where: { id: withdrawal.id },
        data: {
          status: InstructorWithdrawalStatus.PAID,
          transferReference: ref,
          settledAt: new Date(),
          reviewedByUserId: input.ownerUserId,
          reviewedAt: new Date(),
          ownerNote: input.ownerNote?.trim() || withdrawal.ownerNote,
        },
      });
    });
  }

  async ensureFinanceSettings() {
    return this.prisma.platformFinanceSetting.upsert({
      where: { id: "default" },
      create: { id: "default" },
      update: {},
    });
  }

  async ensureWallet(instructorProfileId: string) {
    return this.prisma.instructorWallet.upsert({
      where: { instructorProfileId },
      create: { instructorProfileId },
      update: {},
    });
  }
}
