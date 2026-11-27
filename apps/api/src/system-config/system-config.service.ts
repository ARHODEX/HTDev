import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import {
  GatewayCredentialsStatus,
  IntegrationProvider,
  PaymentProvider,
  SystemConfigValueType,
  UnassignedOrderFinanceRule,
  type Prisma,
} from "@zharfa/database";
import { AuditService } from "../admin/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import {
  decryptSystemSecret,
  encryptSystemSecret,
  isSystemConfigEncryptionReady,
  last4,
  maskSecret,
} from "./system-config-crypto";
import {
  CONFIG_CATEGORIES,
  getSettingDef,
  SYSTEM_CONFIG_REGISTRY,
  type ConfigCategoryId,
  type ConfigSettingDef,
} from "./system-config.registry";

export type SettingStatus =
  | "configured"
  | "missing"
  | "invalid"
  | "env_managed"
  | "defaulted"
  | "not_implemented";

export type SettingPublicView = {
  key: string;
  category: ConfigCategoryId;
  label: string;
  description: string;
  valueType: ConfigSettingDef["valueType"];
  isSecret: boolean;
  ownership: ConfigSettingDef["ownership"];
  source: "environment" | "database" | "default" | "missing" | "not_implemented";
  status: SettingStatus;
  editable: boolean;
  clearable: boolean;
  testable: boolean;
  restartRequired: boolean;
  required: boolean;
  /** Non-secret value when safe to show. */
  value: string | number | boolean | null;
  secretMasked: string | null;
  secretPresent: boolean;
  envPresent: boolean;
  defaultValue: string | number | boolean | null;
  updatedAt: string | null;
  updatedById: string | null;
  version: number | null;
  lastTestedAt: string | null;
  lastTestOk: boolean | null;
  lastTestError: string | null;
  deepLink: string | null;
};

function envTruthy(raw: string | undefined): boolean {
  return raw === "true" || raw === "1";
}

function envHas(key: string | undefined): boolean {
  if (!key) return false;
  return Boolean(process.env[key]?.trim());
}

function envRaw(key: string | undefined): string | null {
  if (!key) return null;
  const v = process.env[key]?.trim();
  return v || null;
}

function parseStored(
  def: ConfigSettingDef,
  plain: string | null,
): string | number | boolean | null {
  if (plain == null || plain === "") return null;
  if (def.valueType === "boolean") return plain === "true" || plain === "1";
  if (def.valueType === "number") {
    const n = Number(plain);
    return Number.isFinite(n) ? n : null;
  }
  return plain;
}

function stringifyValue(
  def: ConfigSettingDef,
  value: string | number | boolean | null | undefined,
): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}

@Injectable()
export class SystemConfigService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  categories() {
    return CONFIG_CATEGORIES;
  }

  encryptionStatus() {
    return {
      ready: isSystemConfigEncryptionReady(),
      keyEnv: "SYSTEM_CONFIG_ENCRYPTION_KEY",
    };
  }

  async overview() {
    const settings = await this.listSettings();
    const byCategory = CONFIG_CATEGORIES.map((cat) => {
      const items = settings.filter((s) => s.category === cat.id);
      return {
        ...cat,
        total: items.length,
        configured: items.filter((s) => s.status === "configured" || s.status === "env_managed").length,
        missing: items.filter((s) => s.status === "missing").length,
        invalid: items.filter((s) => s.status === "invalid").length,
        notImplemented: items.filter((s) => s.status === "not_implemented").length,
        restartRequired: items.filter((s) => s.restartRequired).length,
      };
    });

    const integrations = {
      payments: settings.find((s) => s.key === "payments.gateways")?.status ?? "missing",
      sms: settings.find((s) => s.key === "sms.sms_ir.api_key")?.status ?? "missing",
      email: "not_implemented" as const,
      spotplayer: settings.find((s) => s.key === "external.spotplayer")?.status ?? "missing",
      openai: settings.find((s) => s.key === "ai.openai")?.status ?? "missing",
      encryption: this.encryptionStatus(),
    };

    return {
      generatedAt: new Date().toISOString(),
      totals: {
        settings: settings.length,
        configured: settings.filter((s) =>
          ["configured", "env_managed", "defaulted"].includes(s.status),
        ).length,
        missing: settings.filter((s) => s.status === "missing").length,
        secrets: settings.filter((s) => s.isSecret).length,
        editable: settings.filter((s) => s.editable).length,
      },
      categories: byCategory,
      integrations,
      settings,
    };
  }

  async listSettings(opts?: {
    category?: ConfigCategoryId;
    q?: string;
  }): Promise<SettingPublicView[]> {
    const defs = SYSTEM_CONFIG_REGISTRY.filter((d) => {
      if (opts?.category && d.category !== opts.category) return false;
      if (opts?.q) {
        const q = opts.q.trim().toLowerCase();
        const hay = `${d.key} ${d.label} ${d.description} ${d.envKey ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const entryKeys = defs
      .filter((d) => d.domain === "system_config")
      .map((d) => d.key);
    const entries = entryKeys.length
      ? await this.prisma.systemConfigEntry.findMany({
          where: { key: { in: entryKeys } },
        })
      : [];
    const entryByKey = new Map(entries.map((e) => [e.key, e]));

    await Promise.all([this.ensureFinance(), this.ensureVideoSecurity()]);

    const [gateways, spot, openai, google, finance, videoSec] =
      await Promise.all([
        this.prisma.paymentGatewaySetting.findMany(),
        this.prisma.spotPlayerSetting.findUnique({ where: { id: "default" } }),
        this.prisma.integrationCredential.findUnique({
          where: { provider: IntegrationProvider.OPENAI },
        }),
        this.prisma.integrationCredential.findUnique({
          where: { provider: IntegrationProvider.GOOGLE_OAUTH },
        }),
        this.prisma.platformFinanceSetting.findUnique({
          where: { id: "default" },
        }),
        this.prisma.videoSecuritySetting.findUnique({
          where: { id: "default" },
        }),
      ]);

    return defs.map((def) =>
      this.toView(def, {
        entry: entryByKey.get(def.key) ?? null,
        gateways,
        spot,
        openai,
        google,
        finance,
        videoSec,
      }),
    );
  }

  async getSetting(key: string): Promise<SettingPublicView> {
    const list = await this.listSettings();
    const found = list.find((s) => s.key === key);
    if (!found) throw new BadRequestException("کلید تنظیمات نامعتبر است.");
    return found;
  }

  /**
   * Runtime resolve for hybrid/system_config keys.
   * Env wins when present. Never returns secrets to callers that serialize to HTTP —
   * only internal Nest consumers should call this for secrets.
   */
  async resolveRuntimeValue(
    key: string,
  ): Promise<{
    value: string | null;
    source: "environment" | "database" | "default" | "missing";
  }> {
    const def = getSettingDef(key);
    if (!def) return { value: null, source: "missing" };

    if (def.envKey) {
      const env = envRaw(def.envKey);
      if (env) return { value: env, source: "environment" };
    }

    if (def.domain === "system_config") {
      const row = await this.prisma.systemConfigEntry.findUnique({
        where: { key },
      });
      if (row) {
        if (def.isSecret && row.valueEncrypted) {
          if (!isSystemConfigEncryptionReady()) {
            return { value: null, source: "missing" };
          }
          const plain = decryptSystemSecret(row.valueEncrypted);
          if (plain?.trim()) return { value: plain.trim(), source: "database" };
        } else if (!def.isSecret && row.valuePlain != null && row.valuePlain !== "") {
          return { value: row.valuePlain, source: "database" };
        }
      }
    }

    if (def.defaultValue !== undefined && def.defaultValue !== null) {
      return {
        value: stringifyValue(def, def.defaultValue),
        source: "default",
      };
    }
    return { value: null, source: "missing" };
  }

  async updateSetting(
    actorId: string | null,
    input: {
      key: string;
      value?: string | number | boolean | null;
      secret?: string;
      replaceSecret?: boolean;
      clearSecret?: boolean;
      clearValue?: boolean;
    },
  ): Promise<SettingPublicView> {
    const def = getSettingDef(input.key);
    if (!def) throw new BadRequestException("کلید تنظیمات نامعتبر است.");
    if (!def.editable) {
      throw new ForbiddenException("این تنظیم از پنل قابل ویرایش نیست.");
    }
    if (def.ownership === "env" || def.ownership === "not_implemented") {
      throw new ForbiddenException(
        "این تنظیم توسط محیط استقرار مدیریت می‌شود و قابل بازنویسی نیست.",
      );
    }

    if (def.domain === "finance") {
      return this.updateFinanceField(actorId, def, input.value);
    }
    if (def.domain === "video_security") {
      return this.updateVideoSecurityField(actorId, def, input.value);
    }
    if (def.domain === "payment_gateway") {
      throw new BadRequestException(
        "پرچم‌های درگاه را از مسیر /admin/payments یا PATCH اختصاصی درگاه ویرایش کنید.",
      );
    }
    if (def.domain === "spotplayer" || def.domain === "integration") {
      throw new BadRequestException(
        "این یکپارچه‌سازی را از هاب اختصاصی خود (اسپات‌پلیر / یکپارچه‌سازی‌ها) مدیریت کنید.",
      );
    }
    if (def.domain !== "system_config") {
      throw new BadRequestException("دامنهٔ ذخیره‌سازی پشتیبانی نمی‌شود.");
    }

    // Hybrid: env locks the key when present
    if (def.ownership === "hybrid" && def.envKey && envHas(def.envKey)) {
      throw new ForbiddenException(
        `مقدار ${def.envKey} در محیط تنظیم شده و اولویت دارد؛ از پنل قابل بازنویسی نیست.`,
      );
    }

    if (def.isSecret) {
      return this.updateSecretEntry(actorId, def, input);
    }
    return this.updatePlainEntry(actorId, def, input);
  }

  async testSetting(
    actorId: string | null,
    input: { key: string; destination?: string },
  ) {
    const def = getSettingDef(input.key);
    if (!def?.testable) {
      throw new BadRequestException("آزمون برای این تنظیم پشتیبانی نمی‌شود.");
    }

    if (input.key === "sms.sms_ir.api_key") {
      return this.testSms(actorId, input.destination);
    }

    throw new BadRequestException("آزمون برای این کلید پیاده‌سازی نشده است.");
  }

  async auditHistory(page = 1, pageSize = 30) {
    return this.audit.list({
      page,
      pageSize,
      entityType: "SystemConfig",
    });
  }

  // ── private helpers ──────────────────────────────────────────────

  private async updatePlainEntry(
    actorId: string | null,
    def: ConfigSettingDef,
    input: {
      value?: string | number | boolean | null;
      clearValue?: boolean;
    },
  ) {
    this.validatePlain(def, input.value, input.clearValue);

    const existing = await this.prisma.systemConfigEntry.findUnique({
      where: { key: def.key },
    });
    const previous = existing?.valuePlain ?? null;

    if (input.clearValue) {
      if (!def.clearable) {
        throw new BadRequestException("پاک‌کردن این مقدار مجاز نیست.");
      }
      const _row = existing
        ? await this.prisma.systemConfigEntry.update({
            where: { key: def.key },
            data: {
              valuePlain: null,
              version: { increment: 1 },
              updatedById: actorId,
            },
          })
        : null;
      await this.audit.record({
        actorId,
        action: "system_config.clear",
        entityType: "SystemConfig",
        entityId: def.key,
        summary: `پاک‌سازی تنظیم «${def.label}»`,
        metadata: { key: def.key, previous: previous ?? undefined },
      });
      return this.getSetting(def.key);
    }

    const next = stringifyValue(def, input.value ?? null);
    const valueType = this.toPrismaValueType(def);

    if (existing) {
      await this.prisma.systemConfigEntry.update({
        where: { key: def.key },
        data: {
          valuePlain: next,
          valueType,
          isSecret: false,
          category: def.category,
          version: { increment: 1 },
          updatedById: actorId,
        },
      });
    } else {
      await this.prisma.systemConfigEntry.create({
        data: {
          key: def.key,
          category: def.category,
          valueType,
          isSecret: false,
          valuePlain: next,
          updatedById: actorId,
        },
      });
    }

    await this.audit.record({
      actorId,
      action: "system_config.update",
      entityType: "SystemConfig",
      entityId: def.key,
      summary: `به‌روزرسانی تنظیم «${def.label}»`,
      metadata: {
        key: def.key,
        previous: previous ?? undefined,
        next,
        restartRequired: def.restartRequired,
      },
    });

    return this.getSetting(def.key);
  }

  private async updateSecretEntry(
    actorId: string | null,
    def: ConfigSettingDef,
    input: {
      secret?: string;
      replaceSecret?: boolean;
      clearSecret?: boolean;
    },
  ) {
    if (input.clearSecret) {
      if (!def.clearable) {
        throw new BadRequestException("پاک‌کردن این رمز مجاز نیست.");
      }
      const existing = await this.prisma.systemConfigEntry.findUnique({
        where: { key: def.key },
      });
      if (existing) {
        await this.prisma.systemConfigEntry.update({
          where: { key: def.key },
          data: {
            valueEncrypted: null,
            valueLast4: null,
            version: { increment: 1 },
            updatedById: actorId,
          },
        });
      }
      await this.audit.record({
        actorId,
        action: "system_config.secret_clear",
        entityType: "SystemConfig",
        entityId: def.key,
        summary: `پاک‌سازی رمز «${def.label}»`,
        metadata: { key: def.key },
      });
      return this.getSetting(def.key);
    }

    if (!input.replaceSecret) {
      // Empty input → keep existing (no-op success)
      return this.getSetting(def.key);
    }

    const plain = input.secret?.trim() ?? "";
    if (!plain) {
      throw new BadRequestException("برای جایگزینی رمز، مقدار جدید لازم است.");
    }
    if (!isSystemConfigEncryptionReady()) {
      throw new ServiceUnavailableException(
        "کلید SYSTEM_CONFIG_ENCRYPTION_KEY تنظیم نشده؛ ذخیرهٔ رمز ممکن نیست.",
      );
    }

    const encrypted = encryptSystemSecret(plain);
    const valueType = SystemConfigValueType.SECRET;
    const existing = await this.prisma.systemConfigEntry.findUnique({
      where: { key: def.key },
    });

    if (existing) {
      await this.prisma.systemConfigEntry.update({
        where: { key: def.key },
        data: {
          valueEncrypted: encrypted,
          valueLast4: last4(plain),
          valuePlain: null,
          isSecret: true,
          valueType,
          category: def.category,
          version: { increment: 1 },
          updatedById: actorId,
        },
      });
    } else {
      await this.prisma.systemConfigEntry.create({
        data: {
          key: def.key,
          category: def.category,
          valueType,
          isSecret: true,
          valueEncrypted: encrypted,
          valueLast4: last4(plain),
          updatedById: actorId,
        },
      });
    }

    await this.audit.record({
      actorId,
      action: "system_config.secret_replace",
      entityType: "SystemConfig",
      entityId: def.key,
      summary: `جایگزینی رمز «${def.label}»`,
      metadata: { key: def.key, last4: last4(plain) },
    });

    return this.getSetting(def.key);
  }

  private validatePlain(
    def: ConfigSettingDef,
    value: string | number | boolean | null | undefined,
    clear?: boolean,
  ) {
    if (clear) return;
    if (value === undefined) {
      throw new BadRequestException("مقدار الزامی است.");
    }
    if (def.key === "sms.sms_ir.otp_template_id") {
      const s = String(value).trim();
      if (!/^\d+$/.test(s)) {
        throw new BadRequestException("شناسه قالب باید عددی باشد.");
      }
    }
    if (def.valueType === "number" && typeof value === "number") {
      if (!Number.isFinite(value)) {
        throw new BadRequestException("عدد نامعتبر است.");
      }
    }
  }

  private async updateFinanceField(
    actorId: string | null,
    def: ConfigSettingDef,
    value: string | number | boolean | null | undefined,
  ) {
    await this.ensureFinance();
    const data: Prisma.PlatformFinanceSettingUpdateInput = {};
    if (def.key === "finance.defaultInstructorCommissionBps") {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 0 || n > 10000) {
        throw new BadRequestException("bps باید بین ۰ تا ۱۰۰۰۰ باشد.");
      }
      data.defaultInstructorCommissionBps = n;
    } else if (def.key === "finance.minWithdrawalToman") {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0) {
        throw new BadRequestException("حداقل برداشت نامعتبر است.");
      }
      data.minWithdrawalToman = n;
    } else if (def.key === "finance.settlementDays") {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 0) {
        throw new BadRequestException("روزهای تسویه نامعتبر است.");
      }
      data.settlementDays = n;
    } else if (def.key === "finance.unassignedOrderRule") {
      if (value !== "PLATFORM_ONLY") {
        throw new BadRequestException("قانون نامعتبر است.");
      }
      data.unassignedOrderRule = UnassignedOrderFinanceRule.PLATFORM_ONLY;
    }

    await this.prisma.platformFinanceSetting.update({
      where: { id: "default" },
      data,
    });
    await this.audit.record({
      actorId,
      action: "system_config.update",
      entityType: "SystemConfig",
      entityId: def.key,
      summary: `به‌روزرسانی مالی «${def.label}»`,
      metadata: { key: def.key, next: value ?? null },
    });
    return this.getSetting(def.key);
  }

  private async updateVideoSecurityField(
    actorId: string | null,
    def: ConfigSettingDef,
    value: string | number | boolean | null | undefined,
  ) {
    await this.ensureVideoSecurity();
    const data: Prisma.VideoSecuritySettingUpdateInput = {};
    if (def.key === "video.security.maxConcurrentSessions") {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 1 || n > 20) {
        throw new BadRequestException("حد نشست باید بین ۱ تا ۲۰ باشد.");
      }
      data.maxConcurrentSessions = n;
    } else if (def.key === "video.security.playbackTokenTtlSeconds") {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 30 || n > 3600) {
        throw new BadRequestException("TTL باید بین ۳۰ تا ۳۶۰۰ باشد.");
      }
      data.playbackTokenTtlSeconds = n;
    } else if (def.key === "video.security.watermarkEnabled") {
      data.watermarkEnabled = Boolean(value);
    } else if (def.key === "video.security.segmentDeliveryMode") {
      if (value !== "secure_link" && value !== "auth_request") {
        throw new BadRequestException("حالت تحویل نامعتبر است.");
      }
      data.segmentDeliveryMode = value;
    }

    await this.prisma.videoSecuritySetting.update({
      where: { id: "default" },
      data,
    });
    await this.audit.record({
      actorId,
      action: "system_config.update",
      entityType: "SystemConfig",
      entityId: def.key,
      summary: `به‌روزرسانی امنیت ویدیو «${def.label}»`,
      metadata: { key: def.key, next: value ?? null },
    });
    return this.getSetting(def.key);
  }

  private async testSms(actorId: string | null, destination?: string) {
    const dest = destination?.trim() ?? "";
    if (!/^09\d{9}$/.test(dest)) {
      throw new BadRequestException(
        "شماره مقصد آزمون را به صورت ۰۹xxxxxxxxx وارد کنید.",
      );
    }

    const apiKey = await this.resolveRuntimeValue("sms.sms_ir.api_key");
    const templateId = await this.resolveRuntimeValue(
      "sms.sms_ir.otp_template_id",
    );
    const parameterName = await this.resolveRuntimeValue(
      "sms.sms_ir.otp_parameter_name",
    );

    if (!apiKey.value || !templateId.value || !/^\d+$/.test(templateId.value)) {
      throw new ServiceUnavailableException(
        "تنظیمات SMS.ir ناقص است؛ آزمون انجام نشد.",
      );
    }

    const code = "000000";
    const response = await fetch("https://api.sms.ir/v1/send/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/plain",
        "X-API-KEY": apiKey.value,
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        mobile: dest,
        templateId: Number(templateId.value),
        parameters: [
          {
            name: parameterName.value || "CODE",
            value: code,
          },
        ],
      }),
    });

    const result = (await response.json().catch(() => null)) as {
      status?: number;
      message?: string;
    } | null;
    const ok = response.ok && result?.status === 1;

    await this.prisma.systemConfigEntry.upsert({
      where: { key: "sms.sms_ir.api_key" },
      create: {
        key: "sms.sms_ir.api_key",
        category: "sms",
        valueType: SystemConfigValueType.SECRET,
        isSecret: true,
        lastTestedAt: new Date(),
        lastTestOk: ok,
        lastTestError: ok ? null : "SMS.ir test failed",
      },
      update: {
        lastTestedAt: new Date(),
        lastTestOk: ok,
        lastTestError: ok ? null : "SMS.ir test failed",
      },
    });

    await this.audit.record({
      actorId,
      action: "system_config.test",
      entityType: "SystemConfig",
      entityId: "sms.sms_ir.api_key",
      summary: ok
        ? `آزمون پیامک موفق به ${dest.slice(0, 4)}***`
        : `آزمون پیامک ناموفق`,
      metadata: { ok, destinationMasked: `${dest.slice(0, 4)}***` },
    });

    return {
      key: "sms.sms_ir.api_key",
      ok,
      message: ok
        ? "پیامک آزمون ارسال شد."
        : "ارسال پیامک آزمون ناموفق بود.",
      lastTestedAt: new Date().toISOString(),
    };
  }

  private async ensureFinance() {
    await this.prisma.platformFinanceSetting.upsert({
      where: { id: "default" },
      create: { id: "default" },
      update: {},
    });
  }

  private async ensureVideoSecurity() {
    await this.prisma.videoSecuritySetting.upsert({
      where: { id: "default" },
      create: { id: "default" },
      update: {},
    });
  }

  private toPrismaValueType(def: ConfigSettingDef): SystemConfigValueType {
    switch (def.valueType) {
      case "number":
        return SystemConfigValueType.NUMBER;
      case "boolean":
        return SystemConfigValueType.BOOLEAN;
      case "json":
        return SystemConfigValueType.JSON;
      case "secret":
        return SystemConfigValueType.SECRET;
      default:
        return SystemConfigValueType.STRING;
    }
  }

  private toView(
    def: ConfigSettingDef,
    ctx: {
      entry: {
        valuePlain: string | null;
        valueEncrypted: string | null;
        valueLast4: string | null;
        updatedAt: Date;
        updatedById: string | null;
        version: number;
        lastTestedAt: Date | null;
        lastTestOk: boolean | null;
        lastTestError: string | null;
      } | null;
      gateways: Array<{
        provider: PaymentProvider;
        technicalEnabled: boolean;
        checkoutVisible: boolean;
        isDefault: boolean;
        sandboxMode: boolean;
        credentialsStatus: GatewayCredentialsStatus;
        updatedAt: Date;
      }>;
      spot: {
        technicalEnabled: boolean;
        testMode: boolean;
        apiKeyEncrypted: string | null;
        apiKeyLast4: string | null;
        credentialsStatus: GatewayCredentialsStatus;
        licenseEndpoint: string | null;
        updatedAt: Date;
      } | null;
      openai: {
        secretEncrypted: string | null;
        secretLast4: string | null;
        credentialsStatus: GatewayCredentialsStatus;
        lastTestedAt: Date | null;
        lastError: string | null;
        updatedAt: Date;
      } | null;
      google: {
        secretEncrypted: string | null;
        secretLast4: string | null;
        credentialsStatus: GatewayCredentialsStatus;
        configJson: Prisma.JsonValue;
        connectedAt: Date | null;
        updatedAt: Date;
      } | null;
      finance: {
        defaultInstructorCommissionBps: number;
        minWithdrawalToman: { toString(): string } | number;
        settlementDays: number;
        unassignedOrderRule: UnassignedOrderFinanceRule;
        updatedAt: Date;
      } | null;
      videoSec: {
        maxConcurrentSessions: number;
        playbackTokenTtlSeconds: number;
        watermarkEnabled: boolean;
        segmentDeliveryMode: string;
        updatedAt: Date;
      } | null;
    },
  ): SettingPublicView {
    const deepLink = this.deepLinkFor(def);
    const base: SettingPublicView = {
      key: def.key,
      category: def.category,
      label: def.label,
      description: def.description,
      valueType: def.valueType,
      isSecret: def.isSecret,
      ownership: def.ownership,
      source: "missing",
      status: "missing",
      editable: def.editable && def.ownership !== "env" && def.ownership !== "not_implemented",
      clearable: def.clearable,
      testable: def.testable,
      restartRequired: def.restartRequired,
      required: def.required,
      value: null,
      secretMasked: null,
      secretPresent: false,
      envPresent: envHas(def.envKey),
      defaultValue:
        def.defaultValue === undefined ? null : (def.defaultValue as string | number | boolean | null),
      updatedAt: null,
      updatedById: null,
      version: null,
      lastTestedAt: null,
      lastTestOk: null,
      lastTestError: null,
      deepLink,
    };

    if (def.ownership === "not_implemented") {
      return {
        ...base,
        source: "not_implemented",
        status: "not_implemented",
        editable: false,
      };
    }

    if (def.domain === "payment_gateway") {
      const payload = ctx.gateways.map((g) => ({
        provider: g.provider,
        technicalEnabled: g.technicalEnabled,
        checkoutVisible: g.checkoutVisible,
        isDefault: g.isDefault,
        sandboxMode: g.sandboxMode,
        credentialsStatus: g.credentialsStatus,
      }));
      const anyCred = ctx.gateways.some(
        (g) => g.credentialsStatus === GatewayCredentialsStatus.PRESENT,
      );
      return {
        ...base,
        source: "database",
        status: anyCred || ctx.gateways.some((g) => g.technicalEnabled)
          ? "configured"
          : "missing",
        value: JSON.stringify(payload),
        updatedAt: ctx.gateways[0]?.updatedAt.toISOString() ?? null,
        deepLink: "/admin/payments",
        // Flags are edited via the payments hub — PATCH /admin/settings rejects this domain.
        editable: false,
      };
    }

    if (def.domain === "spotplayer") {
      const envKey = envHas("SPOTPLAYER_API_KEY");
      const dbKey = Boolean(ctx.spot?.apiKeyEncrypted);
      const present = envKey || dbKey;
      return {
        ...base,
        source: envKey ? "environment" : dbKey ? "database" : "missing",
        status: present
          ? envKey
            ? "env_managed"
            : "configured"
          : "missing",
        secretPresent: present,
        secretMasked: envKey
          ? maskSecret(process.env.SPOTPLAYER_API_KEY)
          : ctx.spot?.apiKeyLast4
            ? `••••••••${ctx.spot.apiKeyLast4}`
            : null,
        value: ctx.spot
          ? JSON.stringify({
              technicalEnabled: ctx.spot.technicalEnabled,
              testMode: ctx.spot.testMode,
              licenseEndpoint: ctx.spot.licenseEndpoint,
              credentialsStatus: ctx.spot.credentialsStatus,
            })
          : null,
        updatedAt: ctx.spot?.updatedAt.toISOString() ?? null,
        deepLink: "/admin/spotplayer",
        editable: false,
      };
    }

    if (def.key === "ai.openai" || def.key === "external.google_oauth") {
      const row = def.key === "ai.openai" ? ctx.openai : ctx.google;
      const envOpenAi =
        def.key === "ai.openai" && envHas("OPENAI_API_KEY");
      const present = Boolean(row?.secretEncrypted) || envOpenAi;
      return {
        ...base,
        source: envOpenAi
          ? "environment"
          : row?.secretEncrypted
            ? "database"
            : "missing",
        status: present
          ? envOpenAi && !row?.secretEncrypted
            ? "env_managed"
            : "configured"
          : "missing",
        secretPresent: present,
        secretMasked: envOpenAi
          ? maskSecret(process.env.OPENAI_API_KEY)
          : row?.secretLast4
            ? `••••••••${row.secretLast4}`
            : null,
        lastTestedAt: ctx.openai?.lastTestedAt?.toISOString() ?? null,
        lastTestError: ctx.openai?.lastError ?? null,
        updatedAt: row?.updatedAt.toISOString() ?? null,
        deepLink:
          def.key === "ai.openai"
            ? "/admin/integrations"
            : "/admin/seo/google",
        editable: false,
      };
    }

    if (def.domain === "finance" && ctx.finance) {
      let value: string | number | boolean | null = null;
      if (def.key === "finance.defaultInstructorCommissionBps") {
        value = ctx.finance.defaultInstructorCommissionBps;
      } else if (def.key === "finance.minWithdrawalToman") {
        value = Number(ctx.finance.minWithdrawalToman.toString());
      } else if (def.key === "finance.settlementDays") {
        value = ctx.finance.settlementDays;
      } else if (def.key === "finance.unassignedOrderRule") {
        value = ctx.finance.unassignedOrderRule;
      }
      return {
        ...base,
        source: "database",
        status: "configured",
        value,
        updatedAt: ctx.finance.updatedAt.toISOString(),
      };
    }

    if (def.domain === "video_security" && ctx.videoSec) {
      let value: string | number | boolean | null = null;
      if (def.key === "video.security.maxConcurrentSessions") {
        value = ctx.videoSec.maxConcurrentSessions;
      } else if (def.key === "video.security.playbackTokenTtlSeconds") {
        value = ctx.videoSec.playbackTokenTtlSeconds;
      } else if (def.key === "video.security.watermarkEnabled") {
        value = ctx.videoSec.watermarkEnabled;
      } else if (def.key === "video.security.segmentDeliveryMode") {
        value = ctx.videoSec.segmentDeliveryMode;
      }
      return {
        ...base,
        source: "database",
        status: "configured",
        value,
        updatedAt: ctx.videoSec.updatedAt.toISOString(),
      };
    }

    // Env / hybrid / system_config
    if (def.envKey && envHas(def.envKey)) {
      const raw = envRaw(def.envKey)!;
      if (def.isSecret) {
        return {
          ...base,
          source: "environment",
          status: "env_managed",
          secretPresent: true,
          secretMasked: maskSecret(raw),
          editable: false,
        };
      }
      const parsed =
        def.valueType === "boolean"
          ? envTruthy(raw)
          : def.valueType === "number"
            ? Number(raw)
            : raw;
      return {
        ...base,
        source: "environment",
        status: "env_managed",
        value: parsed as string | number | boolean,
        editable: false,
      };
    }

    if (def.domain === "system_config" && ctx.entry) {
      const e = ctx.entry;
      base.updatedAt = e.updatedAt.toISOString();
      base.updatedById = e.updatedById;
      base.version = e.version;
      base.lastTestedAt = e.lastTestedAt?.toISOString() ?? null;
      base.lastTestOk = e.lastTestOk;
      base.lastTestError = e.lastTestError;

      if (def.isSecret) {
        const present = Boolean(e.valueEncrypted);
        return {
          ...base,
          source: present ? "database" : "missing",
          status: present ? "configured" : def.required ? "missing" : "defaulted",
          secretPresent: present,
          secretMasked: e.valueLast4 ? `••••••••${e.valueLast4}` : null,
        };
      }

      const parsed = parseStored(def, e.valuePlain);
      if (parsed !== null) {
        return {
          ...base,
          source: "database",
          status: "configured",
          value: parsed,
        };
      }
    }

    if (def.defaultValue !== undefined && def.defaultValue !== null) {
      return {
        ...base,
        source: "default",
        status: "defaulted",
        value: def.defaultValue as string | number | boolean,
      };
    }

    // Connection-string style: only report present/missing, never value
    if (
      def.isSecret &&
      (def.key === "infra.database_url" || def.key === "infra.redis_url")
    ) {
      return {
        ...base,
        source: envHas(def.envKey) ? "environment" : "missing",
        status: envHas(def.envKey) ? "env_managed" : "missing",
        secretPresent: envHas(def.envKey),
        secretMasked: envHas(def.envKey) ? "••••••••" : null,
        editable: false,
      };
    }

    return {
      ...base,
      source: "missing",
      status: def.required ? "missing" : "defaulted",
    };
  }

  private deepLinkFor(def: ConfigSettingDef): string | null {
    if (def.domain === "payment_gateway") return "/admin/payments";
    if (def.domain === "spotplayer") return "/admin/spotplayer";
    if (def.domain === "integration") {
      return def.key.includes("google")
        ? "/admin/seo/google"
        : "/admin/integrations";
    }
    return null;
  }
}
