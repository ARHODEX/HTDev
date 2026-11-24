import { describe, expect, it, vi } from "vitest";
import { ForbiddenException } from "@nestjs/common";
import { UserRole, TicketStatus } from "@zharfa/database";
import { AdminController } from "./admin.controller";
import { redactAuditMetadata } from "./audit-redact";
import { redactInstructorFinance } from "../instructor/instructor-finance-redaction";
import { TicketsService } from "../tickets/tickets.service";
import { ContentAutomationController } from "../content-automation/content-automation.controller";

const staff = { id: "staff", role: UserRole.STUDENT };
const req = { user: staff } as never;

describe("Wave 11 field-level security", () => {
  it("redacts all dashboard revenue for a generic dashboard reader", async () => {
    const analytics = { dashboard: vi.fn().mockResolvedValue({ summary: { revenueToman: 42, paidOrders: 2 }, series: { revenueByDay: [{ value: 42 }], ordersByDay: [] } }) };
    const authz = { hasPermission: vi.fn().mockResolvedValue(false) };
    const controller = new AdminController({} as never, analytics as never, {} as never, {} as never, authz as never);
    const result = await controller.dashboard({}, req);
    expect(result.summary.revenueToman).toBeNull();
    expect(result.series.revenueByDay).toEqual([]);
    expect(authz.hasPermission).toHaveBeenCalledWith(staff, "analytics.revenue.read");
  });

  it("redacts revenue from course aggregates and recent purchases", async () => {
    const analytics = { coursePerformance: vi.fn().mockResolvedValue({ summary: { revenueToman: 42 }, items: [{ revenueToman: 42 }], recentPurchases: [{ amountToman: 42 }] }) };
    const controller = new AdminController({} as never, analytics as never, {} as never, {} as never, { hasPermission: vi.fn().mockResolvedValue(false) } as never);
    const result = await controller.coursePerformance({}, req);
    expect(result.summary.revenueToman).toBeNull();
    expect(result.items[0]?.revenueToman).toBeNull();
    expect(result.recentPurchases[0]?.amountToman).toBeNull();
  });

  it("redacts instructor finance from list, detail, options and mutation payloads without changing source", () => {
    const profile = { id: "instructor", commissionBps: 1200, wallet: { balance: 99 }, bankAccounts: [{ iban: "secret" }], withdrawals: [{ amount: 99 }], ledgerEntries: [{ amount: 99 }], _count: { courses: 2, withdrawals: 1 } };
    const expected = { ...profile, commissionBps: null, wallet: null, bankAccounts: [], withdrawals: [], ledgerEntries: [], _count: { courses: 2, withdrawals: null }, financeRedacted: true };
    expect(redactInstructorFinance(profile)).toEqual(expected);
    expect(redactInstructorFinance({ items: [profile], total: 1 })).toEqual({ items: [expected], total: 1 });
    expect(redactInstructorFinance([profile])).toEqual([expected]);
    expect(profile.wallet.balance).toBe(99);
  });

  it("redacts nested integration credentials and license bearer values", () => {
    expect(redactAuditMetadata({ clientId: "safe-client", nested: { clientSecret: "private", licenseKey: "key", licenseUrl: "link", accessToken: "token" } })).toEqual({ clientId: "safe-client", nested: { clientSecret: "[redacted]", licenseKey: "[redacted]", licenseUrl: "[redacted]", accessToken: "[redacted]" } });
  });
});

describe("support permissions preserve participant restrictions", () => {
  const ticket = { id: "ticket", userId: "customer", status: TicketStatus.OPEN, subject: "Help" };
  function service(allowed: boolean) {
    const prisma = { ticket: { findUnique: vi.fn().mockResolvedValue(ticket), update: vi.fn().mockResolvedValue(ticket) }, ticketAttachment: { findUnique: vi.fn().mockResolvedValue({ ticket, storageKey: "private", fileName: "help.txt", contentType: "text/plain" }) } };
    const authz = { hasPermission: vi.fn().mockResolvedValue(allowed) };
    const storage = { get: vi.fn().mockResolvedValue(Buffer.from("safe")) };
    const result = new TicketsService(prisma as never, storage as never, {} as never, undefined, authz as never);
    vi.spyOn(result, "adminGet").mockResolvedValue({ id: "ticket" } as never);
    return { result, prisma, authz, storage };
  }

  it("lets tickets.manage STAFF transition another customer's ticket", async () => {
    const { result, prisma, authz } = service(true);
    await result.transition(staff as never, "ticket", TicketStatus.IN_PROGRESS);
    expect(prisma.ticket.update).toHaveBeenCalled();
    expect(authz.hasPermission).toHaveBeenCalledWith(staff, "tickets.manage");
  });

  it("denies the same action immediately after permission revocation", async () => {
    const { result, prisma } = service(false);
    await expect(result.transition(staff as never, "ticket", TicketStatus.IN_PROGRESS)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.ticket.update).not.toHaveBeenCalled();
  });

  it("requires tickets.read for another customer's attachment before touching storage", async () => {
    const denied = service(false);
    await expect(denied.result.downloadAttachment(staff as never, "attachment")).rejects.toBeInstanceOf(ForbiddenException);
    expect(denied.storage.get).not.toHaveBeenCalled();
    const allowed = service(true);
    await allowed.result.downloadAttachment(staff as never, "attachment");
    expect(allowed.authz.hasPermission).toHaveBeenCalledWith(staff, "tickets.read");
  });
});

describe("automation cannot bypass article publication", () => {
  it.each([false, true])("checks publish permission before an auto-publishing run (enqueue=%s)", async (enqueue) => {
    const content = { resolveConfig: vi.fn().mockResolvedValue({ autoPublish: true }), enqueueNow: vi.fn(), runWeeklyBatch: vi.fn() };
    const authz = { assertPermission: vi.fn().mockRejectedValue(new ForbiddenException()) };
    const controller = new ContentAutomationController(content as never, authz as never);
    await expect(controller.run({ enqueue }, req)).rejects.toBeInstanceOf(ForbiddenException);
    expect(authz.assertPermission).toHaveBeenCalledWith(staff, "articles.publish");
    expect(content.enqueueNow).not.toHaveBeenCalled();
    expect(content.runWeeklyBatch).not.toHaveBeenCalled();
  });

  it("pins a non-publishing run's configuration so a second read cannot publish", async () => {
    const content = { resolveConfig: vi.fn().mockResolvedValue({ autoPublish: false }), enqueueNow: vi.fn(), runWeeklyBatch: vi.fn() };
    const authz = { assertPermission: vi.fn() };
    const controller = new ContentAutomationController(content as never, authz as never);
    await controller.run({ enqueue: true, limit: 1 }, req);
    expect(authz.assertPermission).not.toHaveBeenCalled();
    expect(content.enqueueNow).toHaveBeenCalledWith(1, false);
  });
});
