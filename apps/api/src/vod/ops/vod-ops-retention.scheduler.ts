import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { Queue, Worker, type ConnectionOptions, type Job } from "bullmq";
import { AuditService } from "../../admin/audit.service";
import { VodOpsTelemetryService } from "./vod-ops-telemetry.service";

export const VOD_OPS_QUEUE = "zharfa-vod-ops";
export const VOD_OPS_RETENTION_JOB = "vod-ops-retention-purge";
export const VOD_OPS_RETENTION_JOB_ID = "vod-ops-retention-purge-repeatable";

function redisConnection(): ConnectionOptions {
  const redisUrl = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";
  const url = new URL(redisUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}

function envFlag(name: string, fallback: boolean): boolean {
  const raw = process.env[name]?.trim().toLowerCase();
  if (raw == null || raw === "") return fallback;
  return raw === "1" || raw === "true" || raw === "yes" || raw === "on";
}

/**
 * Development/ops retention scheduler — mirrors content-automation BullMQ pattern.
 * Default enabled in non-production; Production must set VOD_OPS_RETENTION_ENABLED=true.
 * Manual POST /admin/vod-ops/retention/purge remains available.
 */
@Injectable()
export class VodOpsRetentionScheduler
  implements OnModuleInit, OnModuleDestroy
{
  private readonly log = new Logger(VodOpsRetentionScheduler.name);
  private queue: Queue | null = null;
  private worker: Worker | null = null;

  constructor(
    private readonly telemetry: VodOpsTelemetryService,
    private readonly audit: AuditService,
  ) {}

  async onModuleInit() {
    const enabledDefault = process.env.NODE_ENV !== "production";
    if (!envFlag("VOD_OPS_RETENTION_ENABLED", enabledDefault)) {
      this.log.log("VOD ops retention scheduler disabled");
      return;
    }
    try {
      const connection = redisConnection();
      this.queue = new Queue(VOD_OPS_QUEUE, { connection });
      this.worker = new Worker(
        VOD_OPS_QUEUE,
        async (job: Job) => this.process(job),
        { connection, concurrency: 1 },
      );
      this.worker.on("failed", (job, err) => {
        this.log.error(
          `vod-ops retention job ${job?.id} failed: ${err.message}`,
        );
      });

      const pattern =
        process.env.VOD_OPS_RETENTION_CRON?.trim() || "15 3 * * *";
      await this.queue.add(
        VOD_OPS_RETENTION_JOB,
        { triggeredBy: "schedule" },
        {
          jobId: VOD_OPS_RETENTION_JOB_ID,
          repeat: { pattern },
          removeOnComplete: 20,
          removeOnFail: 40,
        },
      );
      this.log.log(`VOD ops retention scheduled cron=${pattern}`);
    } catch (err) {
      this.log.warn(
        `VOD ops retention scheduler init failed: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async onModuleDestroy() {
    await this.worker?.close().catch(() => undefined);
    await this.queue?.close().catch(() => undefined);
    this.worker = null;
    this.queue = null;
  }

  private async process(job: Job) {
    if (job.name !== VOD_OPS_RETENTION_JOB) {
      throw new Error(`Unhandled vod-ops job: ${job.name}`);
    }
    const deleted = await this.telemetry.purgeExpired();
    await this.audit.record({
      action: "vod_ops.retention_purge",
      entityType: "VodOpsEvent",
      entityId: null,
      summary: `پاکسازی زمان‌بندی‌شده رویدادهای VOD: ${deleted} ردیف`,
      metadata: {
        deleted,
        retentionDays: 14,
        triggeredBy: "schedule",
        jobId: job.id ?? null,
      },
    });
    return { deleted };
  }
}
