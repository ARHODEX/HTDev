import { Injectable, NotFoundException } from "@nestjs/common";
import {
  AiStudioJobStatus,
  AiStudioJobType,
  Prisma,
} from "@zharfa/database";
import { isAiStudioV1Enabled } from "../ai/ai-router.service";
import { PrismaService } from "../prisma/prisma.service";

export type AuditFinding = {
  severity: "info" | "low" | "medium" | "high";
  title: string;
  evidence: string;
  affectedUrl: string;
  recommendation: string;
  checkedAt: string;
};

/**
 * Read-only technical / SEO surface audit for DXCode public site.
 * No exploits, no auth bypass, no load tests.
 */
@Injectable()
export class AuditReadonlyService {
  constructor(private readonly prisma: PrismaService) {}

  private assertEnabled() {
    if (!isAiStudioV1Enabled()) throw new NotFoundException();
  }

  async runPublicAudit(actorUserId: string | null, baseUrl?: string) {
    this.assertEnabled();
    const origin = (baseUrl?.trim() || process.env.PUBLIC_SITE_URL?.trim() || "https://dxcode.ir").replace(
      /\/$/,
      "",
    );
    // Only allow dxcode.ir hosts for outbound audit fetches
    let hostname: string;
    try {
      hostname = new URL(origin).hostname.toLowerCase();
    } catch {
      hostname = "";
    }
    if (hostname !== "dxcode.ir" && hostname !== "www.dxcode.ir") {
      // Still allow recording a local/doc finding without fetching arbitrary hosts
      const findings: AuditFinding[] = [
        {
          severity: "medium",
          title: "Audit base URL outside dxcode.ir allowlist",
          evidence: origin,
          affectedUrl: origin,
          recommendation: "Set PUBLIC_SITE_URL to https://dxcode.ir for production audits.",
          checkedAt: new Date().toISOString(),
        },
      ];
      return this.persist(actorUserId, origin, findings);
    }

    const findings: AuditFinding[] = [];
    const checkedAt = new Date().toISOString();

    for (const path of ["/robots.txt", "/sitemap.xml", "/"]) {
      const url = `${origin}${path}`;
      try {
        const res = await fetch(url, {
          method: "GET",
          redirect: "manual",
          signal: AbortSignal.timeout(10_000),
          headers: {
            "User-Agent": "DXCodeAIStudioAudit/1.0 (+https://dxcode.ir; read-only)",
          },
        });
        findings.push({
          severity: res.ok ? "info" : "medium",
          title: `HTTP ${res.status} for ${path}`,
          evidence: `status=${res.status}; content-type=${res.headers.get("content-type") ?? "n/a"}`,
          affectedUrl: url,
          recommendation: res.ok
            ? "Accessible."
            : "Investigate availability / CDN rules for this public path.",
          checkedAt,
        });

        if (path === "/" && res.ok) {
          const html = (await res.text()).slice(0, 200_000);
          if (!/rel=["']canonical["']/i.test(html)) {
            findings.push({
              severity: "low",
              title: "Canonical link not detected on home HTML",
              evidence: "No rel=canonical in first 200KB",
              affectedUrl: url,
              recommendation: "Confirm canonical tags in public layout.",
              checkedAt,
            });
          }
          if (!/<meta[^>]+name=["']description["']/i.test(html)) {
            findings.push({
              severity: "low",
              title: "Meta description not detected on home",
              evidence: "No meta description in sample HTML",
              affectedUrl: url,
              recommendation: "Ensure home meta description is present.",
              checkedAt,
            });
          }
          const httpsHeaders = [
            "strict-transport-security",
            "content-security-policy",
            "x-content-type-options",
          ];
          for (const h of httpsHeaders) {
            if (!res.headers.get(h)) {
              findings.push({
                severity: "low",
                title: `Missing security header: ${h}`,
                evidence: "Header absent on home response",
                affectedUrl: url,
                recommendation: `Add ${h} at edge/origin if appropriate.`,
                checkedAt,
              });
            }
          }
        }
      } catch (error) {
        findings.push({
          severity: "high",
          title: `Fetch failed for ${path}`,
          evidence: error instanceof Error ? error.name : "fetch_error",
          affectedUrl: url,
          recommendation: "Check DNS/CDN/network from API host.",
          checkedAt,
        });
      }
    }

    return this.persist(actorUserId, origin, findings);
  }

  private async persist(
    actorUserId: string | null,
    origin: string,
    findings: AuditFinding[],
  ) {
    const job = await this.prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.SEO_AUDIT,
        status: AiStudioJobStatus.SUCCEEDED,
        requestedByUserId: actorUserId,
        provider: "none",
        progress: 100,
        startedAt: new Date(),
        completedAt: new Date(),
        resultJson: {
          origin,
          findings,
          mode: "read_only",
        } as Prisma.InputJsonValue,
      },
    });

    await this.prisma.aiStudioAuditEvent.create({
      data: {
        jobId: job.id,
        actorUserId: actorUserId ?? undefined,
        action: "audit.readonly",
        summary: "ممیزی فقط‌خواندنی SEO/سطح عمومی",
        metadata: {
          findingCount: findings.length,
          origin,
        } as Prisma.InputJsonValue,
      },
    });

    return { jobId: job.id, origin, findings };
  }
}
