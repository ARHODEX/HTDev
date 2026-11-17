import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import {
  Prisma,
  VodOpsOutcome,
  VodOpsSeverity,
} from "@zharfa/database";
import IORedis from "ioredis";
import { PrismaService } from "../../prisma/prisma.service";
import { redactOpsMeta, safeOpsMessage } from "./vod-ops-redact";
import type { VodOpsEmitInput } from "./vod-ops.types";

const RETENTION_DAYS = 14;
const COUNTER_TTL_SEC = 7 * 24 * 3600;

/**
 * Fire-and-forget VOD operational telemetry.
 * Failures never propagate to playback / entitlement / progress callers.
 */
@Injectable()
export class VodOpsTelemetryService implements OnModuleDestroy {
  private readonly logger = new Logger(VodOpsTelemetryService.name);
  private redis: IORedis | null = null;
  private redisFailed = false;
  private emitFailures = 0;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleDestroy() {
    if (this.redis) {
      await this.redis.quit().catch(() => undefined);
      this.redis = null;
    }
  }

  /** Observable signal when telemetry itself is failing. */
  getEmitFailureCount() {
    return this.emitFailures;
  }

  emit(input: VodOpsEmitInput): void {
    void this.emitSafe(input);
  }

  private async emitSafe(input: VodOpsEmitInput): Promise<void> {
    try {
      if (input.bumpCounter) {
        await this.bumpCounter(input.eventName, input.outcome);
      }
      // High-volume delivery successes: Redis counter only (no DB row per segment/playlist).
      // Failures/denials still persist for ops. Key denials use delivery.key without bump-skip.
      if (
        input.bumpCounter &&
        input.outcome === "SUCCESS" &&
        (input.eventName.startsWith("delivery.segment") ||
          input.eventName === "delivery.authorize" ||
          input.eventName === "delivery.key")
      ) {
        return;
      }

      await this.prisma.vodOpsEvent.create({
        data: {
          category: input.category,
          eventName: input.eventName,
          severity: (input.severity ??
            (input.outcome === "SUCCESS"
              ? VodOpsSeverity.INFO
              : input.outcome === "DENIED"
                ? VodOpsSeverity.WARNING
                : VodOpsSeverity.ERROR)) as VodOpsSeverity,
          outcome: input.outcome as VodOpsOutcome,
          courseId: input.courseId ?? null,
          lessonId: input.lessonId ?? null,
          videoAssetId: input.videoAssetId ?? null,
          sessionId: input.sessionId ?? null,
          correlationId: input.correlationId ?? null,
          source: input.source ?? "api",
          httpStatus: input.httpStatus ?? null,
          latencyMs: input.latencyMs ?? null,
          errorCategory: input.errorCategory ?? null,
          message: safeOpsMessage(input.message),
          metaJson: (redactOpsMeta(input.meta ?? null) ??
            undefined) as Prisma.InputJsonValue | undefined,
          dedupeKey: input.dedupeKey ?? null,
        },
      });
    } catch (err) {
      // Unique dedupe collisions are expected — not failures.
      const msg = err instanceof Error ? err.message : String(err);
      if (/Unique constraint|dedupeKey/i.test(msg)) return;
      this.emitFailures += 1;
      this.logger.warn(`vod-ops telemetry emit failed: ${msg.slice(0, 160)}`);
    }
  }

  async bumpCounter(eventName: string, outcome: string): Promise<void> {
    try {
      const client = this.getRedis();
      if (!client) return;
      const hour = new Date().toISOString().slice(0, 13).replace(/[-:T]/g, "");
      const key = `vodops:cnt:${eventName}:${outcome}:${hour}`;
      const n = await client.incr(key);
      if (n === 1) await client.expire(key, COUNTER_TTL_SEC);
    } catch {
      this.redisFailed = true;
    }
  }

  async readHourlyCounters(
    eventName: string,
    hoursBack = 24,
  ): Promise<Array<{ hour: string; success: number; failure: number; denied: number }>> {
    const client = this.getRedis();
    if (!client) return [];
    const out: Array<{
      hour: string;
      success: number;
      failure: number;
      denied: number;
    }> = [];
    const now = Date.now();
    try {
      for (let i = hoursBack - 1; i >= 0; i--) {
        const d = new Date(now - i * 3600_000);
        const hour = d.toISOString().slice(0, 13).replace(/[-:T]/g, "");
        const [s, f, den] = await client.mget(
          `vodops:cnt:${eventName}:SUCCESS:${hour}`,
          `vodops:cnt:${eventName}:FAILURE:${hour}`,
          `vodops:cnt:${eventName}:DENIED:${hour}`,
        );
        out.push({
          hour: d.toISOString().slice(0, 13) + ":00:00.000Z",
          success: Number(s ?? 0),
          failure: Number(f ?? 0),
          denied: Number(den ?? 0),
        });
      }
    } catch {
      this.redisFailed = true;
      return [];
    }
    return out;
  }

  redisTelemetryHealthy(): boolean {
    return !this.redisFailed && Boolean(process.env.REDIS_URL?.trim());
  }

  /** Delete ops events older than retention window. */
  async purgeExpired(now = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - RETENTION_DAYS * 86400_000);
    const res = await this.prisma.vodOpsEvent.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });
    return res.count;
  }

  private getRedis(): IORedis | null {
    if (this.redisFailed) return null;
    const url = process.env.REDIS_URL?.trim();
    if (!url) return null;
    if (!this.redis) {
      try {
        this.redis = new IORedis(url, {
          maxRetriesPerRequest: 1,
          enableReadyCheck: true,
          lazyConnect: false,
        });
        this.redis.on("error", () => {
          this.redisFailed = true;
        });
      } catch {
        this.redisFailed = true;
        return null;
      }
    }
    return this.redis;
  }
}
