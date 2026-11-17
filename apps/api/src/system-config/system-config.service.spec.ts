import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  encryptSystemSecret,
  isSystemConfigEncryptionReady,
} from "./system-config-crypto";
import { SystemConfigService } from "./system-config.service";

describe("SystemConfigService security", () => {
  const audit = { record: vi.fn(), list: vi.fn() };
  let prisma: {
    systemConfigEntry: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
    };
    paymentGatewaySetting: { findMany: ReturnType<typeof vi.fn> };
    spotPlayerSetting: { findUnique: ReturnType<typeof vi.fn> };
    integrationCredential: { findUnique: ReturnType<typeof vi.fn> };
    platformFinanceSetting: {
      findUnique: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    videoSecuritySetting: {
      findUnique: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    vi.stubEnv(
      "SYSTEM_CONFIG_ENCRYPTION_KEY",
      "dev-system-config-encryption-key-32chars-min",
    );
    prisma = {
      systemConfigEntry: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }) => ({
          ...data,
          updatedAt: new Date(),
          version: 1,
          updatedById: data.updatedById ?? null,
          lastTestedAt: null,
          lastTestOk: null,
          lastTestError: null,
        })),
        update: vi.fn().mockImplementation(async ({ data }) => ({
          key: "sms.sms_ir.otp_template_id",
          valuePlain: data.valuePlain ?? null,
          valueEncrypted: data.valueEncrypted ?? null,
          valueLast4: data.valueLast4 ?? null,
          updatedAt: new Date(),
          version: 2,
          updatedById: "owner-1",
          lastTestedAt: null,
          lastTestOk: null,
          lastTestError: null,
        })),
        upsert: vi.fn(),
      },
      paymentGatewaySetting: { findMany: vi.fn().mockResolvedValue([]) },
      spotPlayerSetting: { findUnique: vi.fn().mockResolvedValue(null) },
      integrationCredential: { findUnique: vi.fn().mockResolvedValue(null) },
      platformFinanceSetting: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn(),
        update: vi.fn(),
      },
      videoSecuritySetting: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn(),
        update: vi.fn(),
      },
    };
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("never returns secret plaintext in listSettings", async () => {
    vi.stubEnv("SMS_IR_API_KEY", "super-secret-sms-key");
    const svc = new SystemConfigService(prisma as never, audit as never);
    const rows = await svc.listSettings({ category: "sms" });
    const sms = rows.find((r) => r.key === "sms.sms_ir.api_key");
    expect(sms?.secretPresent).toBe(true);
    expect(sms?.secretMasked).toContain("••••");
    expect(JSON.stringify(sms)).not.toContain("super-secret-sms-key");
  });

  it("rejects env-managed hybrid secret writes", async () => {
    vi.stubEnv("SMS_IR_API_KEY", "from-env");
    const svc = new SystemConfigService(prisma as never, audit as never);
    await expect(
      svc.updateSetting("owner-1", {
        key: "sms.sms_ir.api_key",
        replaceSecret: true,
        secret: "new-key",
      }),
    ).rejects.toThrow(/محیط/);
  });

  it("fails closed when encryption key missing on secret replace", async () => {
    vi.stubEnv("SYSTEM_CONFIG_ENCRYPTION_KEY", "");
    expect(isSystemConfigEncryptionReady()).toBe(false);
    const svc = new SystemConfigService(prisma as never, audit as never);
    await expect(
      svc.updateSetting("owner-1", {
        key: "sms.sms_ir.api_key",
        replaceSecret: true,
        secret: "new-key",
      }),
    ).rejects.toThrow(/SYSTEM_CONFIG_ENCRYPTION_KEY/);
  });

  it("keeps existing secret when replaceSecret is false", async () => {
    const svc = new SystemConfigService(prisma as never, audit as never);
    prisma.systemConfigEntry.findUnique.mockResolvedValue({
      key: "sms.sms_ir.api_key",
      valueEncrypted: encryptSystemSecret("existing"),
      valueLast4: "ting",
      valuePlain: null,
      updatedAt: new Date(),
      updatedById: null,
      version: 1,
      lastTestedAt: null,
      lastTestOk: null,
      lastTestError: null,
    });
    await svc.updateSetting("owner-1", {
      key: "sms.sms_ir.api_key",
      secret: "",
      replaceSecret: false,
    });
    expect(prisma.systemConfigEntry.update).not.toHaveBeenCalled();
    expect(prisma.systemConfigEntry.create).not.toHaveBeenCalled();
  });

  it("audits secret replace without plaintext", async () => {
    const svc = new SystemConfigService(prisma as never, audit as never);
    await svc.updateSetting("owner-1", {
      key: "sms.sms_ir.api_key",
      replaceSecret: true,
      secret: "brand-new-secret-value",
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "system_config.secret_replace",
        metadata: expect.objectContaining({ key: "sms.sms_ir.api_key" }),
      }),
    );
    const firstCall = audit.record.mock.calls[0]?.[0] as
      | { metadata?: Record<string, unknown> }
      | undefined;
    expect(firstCall).toBeTruthy();
    expect(JSON.stringify(firstCall?.metadata ?? {})).not.toContain(
      "brand-new-secret-value",
    );
  });

  it("rejects editing SESSION_SECRET via admin", async () => {
    const svc = new SystemConfigService(prisma as never, audit as never);
    await expect(
      svc.updateSetting("owner-1", {
        key: "auth.session_secret",
        replaceSecret: true,
        secret: "nope",
      }),
    ).rejects.toThrow();
  });
});
