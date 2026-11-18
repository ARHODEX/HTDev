/**
 * Wave 8 — audit pagination/filter/redaction + traffic breakdown on isolated DB.
 * DATABASE_URL must include zharfa_wave3_test / zharfa_wave8_test / zharfa_wave_a_test.
 */
import {
  ActivityActorKind,
  PrismaClient,
  UserRole,
} from "@zharfa/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AuditService } from "./audit.service";
import { ProductAnalyticsService } from "../analytics/analytics.service";

const url = process.env.DATABASE_URL ?? "";
const isolated =
  /zharfa_wave3_test|zharfa_wave5_test|zharfa_wave6_test|zharfa_wave7_test|zharfa_wave8_test|zharfa_wave9_test|zharfa_wave_a_test/.test(
    url,
  );

describe.skipIf(!isolated)(
  "Wave 8 system intelligence (isolated DB)",
  () => {
    const prisma = new PrismaClient();
    const audit = new AuditService(prisma as never);
    const analytics = new ProductAnalyticsService(prisma as never);
    const prefix = `w8_${Date.now().toString(36)}_`;
    let ownerId = "";

    beforeAll(async () => {
      const owner = await prisma.user.create({
        data: {
          username: `${prefix}owner`,
          usernameNormalized: `${prefix}owner`,
          email: `${prefix}owner@example.com`,
          displayName: "W8 Owner",
          role: UserRole.OWNER,
        },
      });
      ownerId = owner.id;

      for (let i = 0; i < 35; i += 1) {
        await audit.record({
          actorId: ownerId,
          actorKind: ActivityActorKind.OWNER,
          action: i % 2 === 0 ? "order.refund" : "settings.update",
          entityType: i % 2 === 0 ? "Order" : "SystemConfig",
          entityId: `${prefix}ent_${i}`,
          summary: `${prefix} summary ${i}`,
          metadata:
            i === 0
              ? {
                  password: "should-not-leak",
                  otp: "999999",
                  apiKey: "sk-live-secret",
                  before: { displayName: "A" },
                  after: { displayName: "B" },
                }
              : { note: "ok" },
        });
      }

      const session = await prisma.analyticsSession.create({
        data: {
          anonymousId: `${prefix}anon`,
          userId: ownerId,
          firstPath: "/",
          lastPath: "/courses",
          deviceCategory: "desktop",
          utmSource: "newsletter",
          ipAddress: "203.0.113.10",
        },
      });
      await prisma.analyticsEvent.create({
        data: {
          eventName: "page_view",
          occurredAt: new Date(),
          anonymousId: `${prefix}anon`,
          userId: ownerId,
          sessionId: session.id,
          pagePath: "/courses",
          deviceCategory: "desktop",
          source: "newsletter",
        },
      });
    });

    afterAll(async () => {
      await prisma.analyticsEvent.deleteMany({
        where: { anonymousId: `${prefix}anon` },
      });
      await prisma.analyticsSession.deleteMany({
        where: { anonymousId: `${prefix}anon` },
      });
      await prisma.activityLog.deleteMany({
        where: { summary: { startsWith: prefix } },
      });
      await prisma.user.deleteMany({ where: { id: ownerId } });
      await prisma.$disconnect();
    });

    it("paginates and filters activity logs", async () => {
      const page1 = await audit.list({
        q: prefix,
        page: 1,
        pageSize: 10,
      });
      expect(page1.total).toBeGreaterThanOrEqual(35);
      expect(page1.items).toHaveLength(10);
      expect(page1.totalPages).toBeGreaterThanOrEqual(4);

      const page2 = await audit.list({
        q: prefix,
        page: 2,
        pageSize: 10,
      });
      expect(page2.items[0]?.id).not.toBe(page1.items[0]?.id);

      const refunds = await audit.list({
        q: prefix,
        action: "order.refund",
        pageSize: 100,
      });
      expect(refunds.items.every((r) => r.action === "order.refund")).toBe(
        true,
      );
      expect(refunds.total).toBeGreaterThanOrEqual(17);
    });

    it("redacts secrets from audit metadata", async () => {
      const page = await audit.list({
        q: `${prefix} summary 0`,
        pageSize: 5,
      });
      const row = page.items.find((r) => r.summary.includes("summary 0"));
      expect(row).toBeTruthy();
      const meta = row?.metadata as Record<string, unknown>;
      expect(meta.password).toBe("[redacted]");
      expect(meta.otp).toBe("[redacted]");
      expect(meta.apiKey).toBe("[redacted]");
      expect(meta.before).toEqual({ displayName: "A" });
      expect(JSON.stringify(meta)).not.toContain("should-not-leak");
      expect(JSON.stringify(meta)).not.toContain("999999");
      expect(JSON.stringify(meta)).not.toContain("sk-live-secret");
    });

    it("does not allow mutating historical activity via list surface", async () => {
      const before = await audit.list({ q: prefix, pageSize: 1 });
      const id = before.items[0]?.id;
      expect(id).toBeTruthy();
      // AuditService exposes no update/delete — immutability by API surface.
      expect(
        Object.getOwnPropertyNames(Object.getPrototypeOf(audit)).filter(
          (n) => n === "update" || n === "delete" || n === "patch",
        ),
      ).toEqual([]);
      const after = await prisma.activityLog.findUnique({ where: { id: id! } });
      expect(after?.summary).toBe(before.items[0]?.summary);
    });

    it("returns first-party device and source breakdowns for traffic", async () => {
      const from = new Date(Date.now() - 86400000);
      const to = new Date(Date.now() + 86400000);
      const overview = await analytics.overview(from, to);
      expect(overview.summary.pageViews).toBeGreaterThanOrEqual(1);
      expect(
        overview.deviceBreakdown.some(
          (d) => d.device === "desktop" && d.sessions >= 1,
        ),
      ).toBe(true);
      expect(
        overview.sourceBreakdown.some(
          (s) => s.source === "newsletter" && s.sessions >= 1,
        ),
      ).toBe(true);
      expect(
        overview.limitations.some((l) => l.includes("GA4")),
      ).toBe(true);
    });
  },
);
