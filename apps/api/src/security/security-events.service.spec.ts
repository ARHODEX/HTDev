import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { SecurityEventsService } from "./security-events.service";

describe("SecurityEventsService.recent mapping", () => {
  it("exposes ipAddress from column or meta, plus fingerprint/detail fields", async () => {
    const ip = "203.0.113.44";
    const ipHash = createHash("sha256").update(ip).digest("hex");
    const createdAt = new Date("2026-11-25T08:00:00.000Z");
    const prisma = {
      securityEvent: {
        findMany: async () => [
          {
            id: "evt_1",
            type: "AUTH_FAILURE",
            path: "/identity/otp/verify",
            method: "POST",
            ipHash,
            ipAddress: ip,
            userAgent: "Mozilla/5.0 TestAgent",
            metaJson: {
              reason: "invalid_or_expired_otp",
              phoneMasked: "0912***67",
              requestId: "req_abc",
              ip,
            },
            createdAt,
          },
          {
            id: "evt_meta_only",
            type: "AUTH_FAILURE",
            path: "/identity/otp/verify",
            method: "POST",
            ipHash,
            userAgent: null,
            metaJson: { ip: "198.51.100.10", reason: "invalid_or_expired_otp" },
            createdAt,
          },
          {
            id: "evt_legacy",
            type: "SUSPICIOUS_PATH",
            path: "/.env",
            method: "GET",
            ipHash,
            userAgent: null,
            metaJson: null,
            createdAt,
          },
        ],
      },
    };

    const service = new SecurityEventsService(prisma as never);
    const rows = await service.recent(10);

    expect(rows[0]).toMatchObject({
      id: "evt_1",
      ipAddress: ip,
      ipFingerprint: ipHash.slice(0, 12),
      reason: "invalid_or_expired_otp",
      phoneMasked: "0912***67",
      requestId: "req_abc",
      userAgent: "Mozilla/5.0 TestAgent",
    });
    expect(rows[1]).toMatchObject({
      id: "evt_meta_only",
      ipAddress: "198.51.100.10",
      reason: "invalid_or_expired_otp",
    });
    expect(rows[2]).toMatchObject({
      id: "evt_legacy",
      ipAddress: null,
      ipFingerprint: ipHash.slice(0, 12),
      reason: null,
      phoneMasked: null,
    });
  });

  it("stores raw ip in metaJson (and ipAddress when supported)", async () => {
    const create = vi.fn(async (args: { data: Record<string, unknown> }) => args.data);
    const prisma = { securityEvent: { create } };
    const service = new SecurityEventsService(prisma as never);

    await service.record({
      type: "AUTH_FAILURE" as never,
      path: "/identity/otp/verify",
      method: "POST",
      ip: " 198.51.100.9 ",
      userAgent: "ua",
      meta: { reason: "invalid_or_expired_otp" },
    });

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        ipAddress: "198.51.100.9",
        ipHash: createHash("sha256").update("198.51.100.9").digest("hex"),
        userAgent: "ua",
        metaJson: expect.objectContaining({
          reason: "invalid_or_expired_otp",
          ip: "198.51.100.9",
        }),
      }),
    });
  });
});
