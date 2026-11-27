import { describe, it, expect, vi } from "vitest";
import { UserRole } from "@zharfa/database";
import { CommerceService } from "../commerce/commerce.service";
import { TicketsService } from "../tickets/tickets.service";

const actor = {
  id: "test-user-a",
  role: UserRole.STUDENT,
};

const foreignTicket = {
  id: "test-ticket-b",
  userId: "test-user-b",
  status: "OPEN",
};

function serviceWith<T extends object>(
  prototype: T,
  dependencies: Record<string, unknown>,
): T {
  return Object.assign(
    Object.create(prototype),
    dependencies,
  );
}

describe("Resource ownership security", () => {
  it("scopes order lookup to authenticated user", async () => {
    const findFirst = vi.fn().mockResolvedValue(null);

    const service = serviceWith(
      CommerceService.prototype,
      { prisma: { order: { findFirst } } },
    );

    await expect(
      service.getOrderForUser(actor.id, "test-order-b"),
    ).rejects.toMatchObject({ status: 404 });

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "test-order-b",
          userId: actor.id,
        },
      }),
    );
  });

  it("scopes order listing to authenticated user", async () => {
    const findMany = vi.fn().mockResolvedValue([]);

    const service = serviceWith(
      CommerceService.prototype,
      { prisma: { order: { findMany } } },
    );

    await service.listOrdersForUser(actor.id);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: actor.id },
      }),
    );
  });

  it("scopes ticket lookup to authenticated user", async () => {
    const findFirst = vi.fn().mockResolvedValue(null);

    const service = serviceWith(
      TicketsService.prototype,
      { prisma: { ticket: { findFirst } } },
    );

    await expect(
      service.getMine(actor.id, foreignTicket.id),
    ).rejects.toMatchObject({ status: 404 });

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: foreignTicket.id,
          userId: actor.id,
        },
      }),
    );
  });

  it("rejects replies to another user's ticket", async () => {
    const create = vi.fn();

    const service = serviceWith(
      TicketsService.prototype,
      {
        prisma: {
          ticket: {
            findUnique: vi.fn().mockResolvedValue(foreignTicket),
          },
          ticketMessage: { create },
        },
      },
    );

    await expect(
      service.replyAsStudent(
        actor as any,
        foreignTicket.id,
        { body: "Synthetic security test" } as any,
      ),
    ).rejects.toMatchObject({ status: 403 });

    expect(create).not.toHaveBeenCalled();
  });

  it("rejects another user's attachment before storage access", async () => {
    const get = vi.fn();

    const service = serviceWith(
      TicketsService.prototype,
      {
        prisma: {
          ticketAttachment: {
            findUnique: vi.fn().mockResolvedValue({
              ticket: foreignTicket,
              storageKey: "synthetic-test-key",
            }),
          },
        },
        authz: {
          hasPermission: vi.fn().mockResolvedValue(false),
        },
        storage: { get },
      },
    );

    await expect(
      service.downloadAttachment(
        actor as any,
        "test-attachment-b",
      ),
    ).rejects.toMatchObject({ status: 403 });

    expect(get).not.toHaveBeenCalled();
  });

  it("rejects instructor replies without course assignment", async () => {
    const create = vi.fn();

    const service = serviceWith(
      TicketsService.prototype,
      {
        prisma: {
          instructorProfile: {
            findUnique: vi.fn().mockResolvedValue({
              id: "test-instructor-profile",
              status: "ACTIVE",
            }),
          },
          ticket: {
            findUnique: vi.fn().mockResolvedValue({
              ...foreignTicket,
              courseId: "test-course-b",
            }),
          },
          courseInstructor: {
            findUnique: vi.fn().mockResolvedValue(null),
          },
          ticketMessage: { create },
        },
      },
    );

    await expect(
      service.replyAsInstructor(
        { ...actor, role: UserRole.INSTRUCTOR } as any,
        foreignTicket.id,
        { body: "Synthetic security test" } as any,
      ),
    ).rejects.toMatchObject({ status: 403 });

    expect(create).not.toHaveBeenCalled();
  });
});
