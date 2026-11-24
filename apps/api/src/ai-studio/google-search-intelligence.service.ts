import { Injectable, NotFoundException } from "@nestjs/common";
import {
  AiStudioDataProvenance,
  AiStudioKeywordSource,
  IntegrationProvider,
  Prisma,
} from "@zharfa/database";
import { isAiStudioV1Enabled } from "../ai/ai-router.service";
import { IntegrationsService } from "../integrations/integrations.service";
import { GoogleConnectService } from "../integrations/google-connect.service";
import { PrismaService } from "../prisma/prisma.service";
import { decryptSecret } from "../spotplayer/credential-crypto";

type GscStatusCode =
  | "NOT_CONFIGURED"
  | "NOT_CONNECTED"
  | "CONNECTED"
  | "BLOCKED"
  | "ERROR";

/**
 * Google Search Console + Ads Keyword Planner honesty layer for Wave 17.
 * Never fabricates clicks/impressions/volumes.
 */
@Injectable()
export class GoogleSearchIntelligenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly integrations: IntegrationsService,
    private readonly googleConnect: GoogleConnectService,
  ) {}

  private assertFeature(): void {
    if (!isAiStudioV1Enabled()) throw new NotFoundException();
  }

  async getGoogleWorkspaceStatus() {
    this.assertFeature();
    const gsc = await this.googleConnect.status();
    const ads = await this.adsStatus();

    const gscMissing =
      gsc.code === "NOT_CONFIGURED"
        ? { missing: ["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET"] }
        : gsc.code === "NOT_CONNECTED"
          ? { missing: ["oauth_refresh_token", "search_console_property"] }
          : Prisma.JsonNull;

    await this.prisma.aiStudioGoogleConnection.upsert({
      where: { product: "GOOGLE_SEARCH_CONSOLE" },
      create: {
        product: "GOOGLE_SEARCH_CONSOLE",
        status: gsc.code,
        missingConfigJson: gscMissing,
        updatedAt: new Date(),
      },
      update: {
        status: gsc.code,
        missingConfigJson: gscMissing,
        updatedAt: new Date(),
      },
    });

    await this.prisma.aiStudioGoogleConnection.upsert({
      where: { product: "GOOGLE_ADS" },
      create: {
        product: "GOOGLE_ADS",
        status: ads.code,
        missingConfigJson: ads.missing,
        updatedAt: new Date(),
      },
      update: {
        status: ads.code,
        missingConfigJson: ads.missing,
        updatedAt: new Date(),
      },
    });

    return {
      searchConsole: {
        code: gsc.code as GscStatusCode,
        message: gsc.message,
        credentialsPresent: gsc.credentialsPresent,
        connected: gsc.connected,
        metrics: gsc.metrics,
        note:
          gsc.code === "CONNECTED"
            ? "OAuth متصل است؛ همگام‌سازی Search Analytics فقط با property تأییدشده و توکن معتبر اجرا می‌شود."
            : undefined,
      },
      ads: ads,
      ga4: {
        code: "BLOCKED" as const,
        message:
          "همگام‌سازی GA4 برای موج ۱۷ به‌صورت آماده‌سازی است؛ متریک عملکرد در موج ۲۳ تکمیل می‌شود.",
        missing: ["ga4_property_id", "oauth_analytics_scope_verified"],
      },
    };
  }

  private async adsStatus() {
    const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN?.trim();
    const customerId = process.env.GOOGLE_ADS_CUSTOMER_ID?.trim();
    const loginCustomerId = process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID?.trim();
    const oauth = await this.integrations.get(IntegrationProvider.GOOGLE_OAUTH);

    const missing: string[] = [];
    if (!oauth.oauthConnected) missing.push("google_oauth_refresh_token");
    if (!developerToken) missing.push("GOOGLE_ADS_DEVELOPER_TOKEN");
    if (!customerId) missing.push("GOOGLE_ADS_CUSTOMER_ID");
    if (!loginCustomerId) missing.push("GOOGLE_ADS_LOGIN_CUSTOMER_ID");

    if (missing.length) {
      return {
        code: "BLOCKED" as const,
        message:
          "Keyword Planner در دسترس نیست تا تمام پیش‌نیازهای Google Ads API تأمین شود.",
        missing,
        metrics: null,
        volumeStatus: "UNAVAILABLE" as const,
      };
    }

    return {
      code: "READY_BUT_UNVERIFIED" as const,
      message:
        "متغیرهای Ads تنظیم شده‌اند؛ هنوز یک فراخوانی تأییدشده Keyword Planner در این موج اجرا/ثبت نشده است.",
      missing: [] as string[],
      metrics: null,
      volumeStatus: "UNAVAILABLE" as const,
    };
  }

  /**
   * Pull Search Analytics when refresh token + property are available.
   * Otherwise returns BLOCKED with precise missing config — never fake rows.
   */
  async syncSearchAnalytics(input?: {
    siteUrl?: string;
    startDate?: string;
    endDate?: string;
  }) {
    this.assertFeature();
    const status = await this.googleConnect.status();
    if (status.code === "NOT_CONFIGURED") {
      return {
        code: "BLOCKED" as const,
        message: status.message,
        rows: [] as const,
        missing: ["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET"],
      };
    }
    if (status.code === "NOT_CONNECTED") {
      return {
        code: "BLOCKED" as const,
        message: status.message,
        rows: [] as const,
        missing: ["oauth_refresh_token"],
      };
    }

    const siteUrl = input?.siteUrl?.trim() || process.env.GSC_SITE_URL?.trim();
    if (!siteUrl) {
      return {
        code: "BLOCKED" as const,
        message:
          "ملک Search Console مشخص نیست. GSC_SITE_URL یا siteUrl را تنظیم کنید (مثال: https://dxcode.ir/).",
        rows: [] as const,
        missing: ["GSC_SITE_URL"],
      };
    }

    const row = await this.prisma.integrationCredential.findUnique({
      where: { provider: IntegrationProvider.GOOGLE_OAUTH },
    });
    if (!row?.oauthRefreshEncrypted) {
      return {
        code: "BLOCKED" as const,
        message: "توکن refresh گوگل موجود نیست.",
        rows: [] as const,
        missing: ["oauth_refresh_token"],
      };
    }

    const client = await this.integrations.resolveGoogleOAuthClient();
    if (!client) {
      return {
        code: "BLOCKED" as const,
        message: "OAuth client پیکربندی نشده.",
        rows: [] as const,
        missing: ["oauth_client"],
      };
    }

    let refreshToken: string | null = null;
    try {
      refreshToken = decryptSecret(row.oauthRefreshEncrypted);
    } catch {
      refreshToken = null;
    }
    if (!refreshToken) {
      return {
        code: "ERROR" as const,
        message: "رمزگشایی توکن refresh ناموفق بود.",
        rows: [] as const,
        missing: ["decrypt"],
      };
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: client.clientId,
        client_secret: client.clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!tokenRes.ok) {
      return {
        code: "ERROR" as const,
        message: "تازه‌سازی access token گوگل ناموفق بود.",
        rows: [] as const,
        missing: ["access_token_refresh"],
      };
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return {
        code: "ERROR" as const,
        message: "access_token در پاسخ گوگل نبود.",
        rows: [] as const,
        missing: ["access_token"],
      };
    }

    const end = input?.endDate ?? new Date().toISOString().slice(0, 10);
    const start =
      input?.startDate ??
      new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const apiUrl = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
    const analyticsRes = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        startDate: start,
        endDate: end,
        dimensions: ["query"],
        rowLimit: 50,
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!analyticsRes.ok) {
      const errText = await analyticsRes.text().catch(() => "");
      return {
        code: "ERROR" as const,
        message: `Search Analytics خطا داد (HTTP ${analyticsRes.status}).`,
        detail: errText.slice(0, 300),
        rows: [] as const,
        missing: ["search_analytics_permission_or_property"],
      };
    }

    const payload = (await analyticsRes.json()) as {
      rows?: Array<{
        keys?: string[];
        clicks?: number;
        impressions?: number;
        ctr?: number;
        position?: number;
      }>;
    };
    const rows = payload.rows ?? [];
    const retrievedAt = new Date();

    for (const r of rows.slice(0, 50)) {
      const query = r.keys?.[0];
      if (!query) continue;
      await this.prisma.aiStudioKeywordOpportunity.create({
        data: {
          primaryKeyword: query.slice(0, 200),
          source: AiStudioKeywordSource.GOOGLE_SEARCH_CONSOLE,
          provenance: AiStudioDataProvenance.VERIFIED,
          volumeLabel: "GSC_IMPRESSIONS",
          volumeValue:
            typeof r.impressions === "number"
              ? Math.round(r.impressions)
              : null,
          competition:
            typeof r.position === "number"
              ? `avg_position:${r.position.toFixed(1)}`
              : null,
          geoScope: "GSC_PROPERTY",
          language: null,
          retrievedAt,
          notes: JSON.stringify({
            clicks: r.clicks ?? null,
            impressions: r.impressions ?? null,
            ctr: r.ctr ?? null,
            position: r.position ?? null,
            siteUrl,
            start,
            end,
            source: "GOOGLE_SEARCH_CONSOLE",
          }),
        },
      });
    }

    await this.prisma.aiStudioGoogleConnection.upsert({
      where: { product: "GOOGLE_SEARCH_CONSOLE" },
      create: {
        product: "GOOGLE_SEARCH_CONSOLE",
        propertyUrl: siteUrl,
        status: "SYNCED",
        lastSyncedAt: retrievedAt,
        updatedAt: retrievedAt,
      },
      update: {
        propertyUrl: siteUrl,
        status: "SYNCED",
        lastSyncedAt: retrievedAt,
        lastError: null,
        updatedAt: retrievedAt,
      },
    });

    return {
      code: "OK" as const,
      message: `‏${rows.length} ردیف Search Analytics ذخیره شد (منبع: GOOGLE_SEARCH_CONSOLE).`,
      siteUrl,
      start,
      end,
      rows: rows.slice(0, 50).map((r) => ({
        query: r.keys?.[0] ?? "",
        clicks: r.clicks ?? null,
        impressions: r.impressions ?? null,
        ctr: r.ctr ?? null,
        position: r.position ?? null,
        source: "GOOGLE_SEARCH_CONSOLE" as const,
        provenance: "VERIFIED" as const,
      })),
    };
  }
}
