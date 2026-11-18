/**
 * Wave 5 — customer directory + ticket inbox on isolated DB only.
 * DATABASE_URL must include zharfa_wave3_test / zharfa_wave5_test / zharfa_wave_a_test.
 */
import {
  CourseOfferKind,
  CoursePublicationStatus,
  EnrollmentAccessSource,
  OrderStatus,
  PrismaClient,
  TicketAuthorRole,
  TicketStatus,
  UserRole,
} from "@zharfa/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AdminService } from "./admin.service";
import { TicketsService } from "../tickets/tickets.service";

const url = process.env.DATABASE_URL ?? "";
const isolated =
  /zharfa_wave3_test|zharfa_wave5_test|zharfa_wave_a_test/.test(url);

describe.skipIf(!isolated)("Wave 5 customer + support (isolated DB)", () => {
  const prisma = new PrismaClient();
  const audit = { record: async () => ({}) };
  const entitlement = {
    evaluateAccess: async () => ({
      entitled: false,
      reason: "test",
      remainingPaidOrderIds: [],
      enrollment: null,
      spotPlayer: null,
    }),
  };
  const admin = new AdminService(
    prisma as never,
    audit as never,
    {} as never,
    {} as never,
    entitlement as never,
    { sendSms: async () => undefined } as never,
  );
  const tickets = new TicketsService(
    prisma as never,
    { put: async () => undefined, get: async () => Buffer.from("") } as never,
    { scan: async () => ({ clean: true }) } as never,
    { emit: async () => undefined } as never,
  );

  const prefix = `w5_${Date.now().toString(36)}_`;
  let ownerId = "";
  let customerId = "";
  let courseId = "";
  let orderId = "";
  let ticketId = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        username: `${prefix}owner`,
        usernameNormalized: `${prefix}owner`,
        email: `${prefix}owner@example.com`,
        displayName: "W5 Owner",
        role: UserRole.OWNER,
      },
    });
    ownerId = owner.id;

    const customer = await prisma.user.create({
      data: {
        username: `${prefix}cust`,
        usernameNormalized: `${prefix}cust`,
        email: `${prefix}cust@example.com`,
        phone: `09${String(Date.now()).slice(-9)}`,
        displayName: "مشتری موج ۵",
        role: UserRole.STUDENT,
        phoneVerifiedAt: new Date(),
      },
    });
    customerId = customer.id;

    const course = await prisma.course.create({
      data: {
        slug: `${prefix}c`,
        title: `${prefix} Course`,
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        priceToman: 120_000,
        publishedAt: new Date(),
      },
    });
    courseId = course.id;

    const order = await prisma.order.create({
      data: {
        userId: customerId,
        courseId,
        listPriceToman: 120_000,
        amountToman: 120_000,
        status: OrderStatus.PAID,
        paidAt: new Date(),
      },
    });
    orderId = order.id;

    await prisma.enrollment.create({
      data: {
        userId: customerId,
        courseId,
        accessSource: EnrollmentAccessSource.PAID_ORDER,
        sourceOrderId: orderId,
      },
    });

    const ticket = await prisma.ticket.create({
      data: {
        userId: customerId,
        courseId,
        subject: `${prefix} support subject`,
        description: "نیاز به کمک در دسترسی دوره",
        status: TicketStatus.OPEN,
      },
    });
    ticketId = ticket.id;
    await prisma.ticketMessage.create({
      data: {
        ticketId,
        authorId: customerId,
        authorRole: TicketAuthorRole.STUDENT,
        body: "سلام، دسترسی ندارم.",
      },
    });
  });

  afterAll(async () => {
    await prisma.ticketAttachment.deleteMany({ where: { ticketId } });
    await prisma.ticketMessage.deleteMany({ where: { ticketId } });
    await prisma.ticket.deleteMany({ where: { id: ticketId } });
    await prisma.enrollment.deleteMany({
      where: { userId: customerId, courseId },
    });
    await prisma.order.deleteMany({ where: { id: orderId } });
    await prisma.course.delete({ where: { id: courseId } }).catch(() => undefined);
    await prisma.user.deleteMany({
      where: { id: { in: [ownerId, customerId] } },
    });
    await prisma.$disconnect();
  });

  it("paginates and searches customers with paid spend aggregate", async () => {
    const page = await admin.listCustomers({
      q: prefix,
      page: 1,
      pageSize: 10,
    });
    expect(page.total).toBeGreaterThanOrEqual(1);
    const row = page.items.find((u) => u.id === customerId);
    expect(row).toBeTruthy();
    expect(row!.paidOrderCount).toBe(1);
    expect(row!.totalSpendToman).toBe(120_000);
    expect(row!.phone).toMatch(/•/);
  });

  it("returns customer 360 with Wave A entitlement honesty", async () => {
    const detail = await admin.getCustomer(customerId);
    expect(detail.summary.paidOrderCount).toBe(1);
    expect(detail.entitlements?.length).toBeGreaterThanOrEqual(1);
    const ent = detail.entitlements![0]!;
    expect(ent.entitled).toBe(true);
    expect(ent.reason).toBe("paid_order");
    expect(ent.financialRefundConfirmed).toBe(false);
    expect(ent.spotPlayer?.remoteRevokeClaimed ?? false).toBe(false);
  });

  it("paginates ticket inbox with counts", async () => {
    const list = await tickets.adminList({
      q: prefix,
      page: 1,
      pageSize: 10,
    });
    expect(list.total).toBeGreaterThanOrEqual(1);
    expect(list.counts.inbox).toBeGreaterThanOrEqual(1);
    expect(list.items.some((t) => t.id === ticketId)).toBe(true);
  });

  it("persists admin reply and moves OPEN → IN_PROGRESS", async () => {
    const owner = await prisma.user.findUniqueOrThrow({ where: { id: ownerId } });
    const before = await prisma.ticket.findUniqueOrThrow({
      where: { id: ticketId },
    });
    expect(before.status).toBe(TicketStatus.OPEN);
    await tickets.replyAsAdmin(owner, ticketId, {
      body: "پاسخ آزمایشی مالک",
    });
    const after = await prisma.ticket.findUniqueOrThrow({
      where: { id: ticketId },
    });
    expect(after.status).toBe(TicketStatus.IN_PROGRESS);
    const messages = await prisma.ticketMessage.findMany({
      where: { ticketId },
      orderBy: { createdAt: "asc" },
    });
    expect(messages.some((m) => m.body.includes("پاسخ آزمایشی"))).toBe(true);
  });

  it("rejects invalid ticket transition", async () => {
    const owner = await prisma.user.findUniqueOrThrow({ where: { id: ownerId } });
    // CLOSED → IN_PROGRESS is not a valid reopen path (only CLOSED/RESOLVED → OPEN).
    await tickets.transition(owner, ticketId, TicketStatus.RESOLVED);
    await tickets.transition(owner, ticketId, TicketStatus.CLOSED);
    await expect(
      tickets.transition(owner, ticketId, TicketStatus.IN_PROGRESS),
    ).rejects.toThrow(/مجاز نیست/);
  });

  it("denies non-owner customer list via service still works for OWNER data shape", async () => {
    // Service itself is OWNER-guarded at controller; assert privacy mask remains.
    const page = await admin.listCustomers({ q: prefix, page: 1, pageSize: 5 });
    for (const item of page.items) {
      if (item.phone) expect(item.phone).not.toMatch(/^\d{11}$/);
    }
  });
});
