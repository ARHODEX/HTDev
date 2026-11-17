import { Injectable, Logger } from "@nestjs/common";
import { Queue } from "bullmq";
import IORedis from "ioredis";
import { PrismaService } from "../../prisma/prisma.service";
import { Inject } from "@nestjs/common";
import { OBJECT_STORAGE } from "../storage/object-storage.module";
import type { ObjectStorageAdapter } from "../storage/object-storage.types";
import {
  VIDEO_TRANSCODE_JOB,
  ZHARFA_VIDEO_QUEUE,
} from "../processing/video-processing.types";
import type { ComponentHealth } from "./vod-ops.types";

const CHECK_TIMEOUT_MS = 2_500;

async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("health-check-timeout")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

@Injectable()
export class VodOpsHealthService {
  private readonly logger = new Logger(VodOpsHealthService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorageAdapter,
  ) {}

  async collect(): Promise<ComponentHealth[]> {
    const checkedAt = new Date().toISOString();
    const [
      api,
      database,
      redis,
      bullmq,
      worker,
      storage,
      sessions,
      authz,
      progress,
      delivery,
      keys,
    ] = await Promise.all([
      this.checkApi(checkedAt),
      this.checkDatabase(checkedAt),
      this.checkRedis(checkedAt),
      this.checkBullMq(checkedAt),
      this.checkWorker(checkedAt),
      this.checkStorage(checkedAt),
      this.checkSessionsDerived(checkedAt),
      this.checkAuthzDerived(checkedAt),
      this.checkProgressDerived(checkedAt),
      this.checkDeliveryDerived(checkedAt),
      this.checkKeyAuthzDerived(checkedAt),
    ]);
    return [
      api,
      authz,
      sessions,
      progress,
      worker,
      bullmq,
      redis,
      database,
      storage,
      delivery,
      keys,
    ];
  }

  private async checkApi(checkedAt: string): Promise<ComponentHealth> {
    return {
      id: "vod_api",
      label: "VOD API",
      status: "healthy",
      detail: "Nest process responding (ops endpoint reached).",
      checkedAt,
    };
  }

  private async checkDatabase(checkedAt: string): Promise<ComponentHealth> {
    const t0 = Date.now();
    try {
      await withTimeout(this.prisma.$queryRaw`SELECT 1`, CHECK_TIMEOUT_MS);
      return {
        id: "database",
        label: "PostgreSQL",
        status: "healthy",
        detail: "SELECT 1 succeeded.",
        checkedAt,
        latencyMs: Date.now() - t0,
      };
    } catch (err) {
      return {
        id: "database",
        label: "PostgreSQL",
        status: "unavailable",
        detail: err instanceof Error ? err.message.slice(0, 120) : "db check failed",
        checkedAt,
        latencyMs: Date.now() - t0,
      };
    }
  }

  private async checkRedis(checkedAt: string): Promise<ComponentHealth> {
    const url = process.env.REDIS_URL?.trim();
    if (!url) {
      return {
        id: "redis",
        label: "Redis",
        status: "unavailable",
        detail: "REDIS_URL is not configured.",
        checkedAt,
      };
    }
    const t0 = Date.now();
    let client: IORedis | null = null;
    try {
      client = new IORedis(url, { maxRetriesPerRequest: 1, lazyConnect: true });
      await withTimeout(client.connect(), CHECK_TIMEOUT_MS);
      const pong = await withTimeout(client.ping(), CHECK_TIMEOUT_MS);
      return {
        id: "redis",
        label: "Redis",
        status: pong === "PONG" ? "healthy" : "degraded",
        detail: pong === "PONG" ? "PING ok." : `Unexpected PING: ${String(pong)}`,
        checkedAt,
        latencyMs: Date.now() - t0,
      };
    } catch (err) {
      return {
        id: "redis",
        label: "Redis",
        status: "unavailable",
        detail: err instanceof Error ? err.message.slice(0, 120) : "redis failed",
        checkedAt,
        latencyMs: Date.now() - t0,
      };
    } finally {
      if (client) await client.quit().catch(() => undefined);
    }
  }

  private async checkBullMq(checkedAt: string): Promise<ComponentHealth> {
    const url = process.env.REDIS_URL?.trim();
    if (!url) {
      return {
        id: "bullmq",
        label: "BullMQ queues",
        status: "unavailable",
        detail: "REDIS_URL missing — queue introspection unavailable.",
        checkedAt,
      };
    }
    const t0 = Date.now();
    let queue: Queue | null = null;
    try {
      const u = new URL(url);
      queue = new Queue(ZHARFA_VIDEO_QUEUE, {
        connection: {
          host: u.hostname,
          port: Number(u.port || 6379),
          password: u.password || undefined,
          maxRetriesPerRequest: null,
        },
      });
      const counts = await withTimeout(queue.getJobCounts(), CHECK_TIMEOUT_MS);
      const waiting = (counts.waiting ?? 0) + (counts.delayed ?? 0);
      const failed = counts.failed ?? 0;
      const status =
        failed > 20 || waiting > 50
          ? "degraded"
          : "healthy";
      return {
        id: "bullmq",
        label: "BullMQ queues",
        status,
        detail: `queue=${ZHARFA_VIDEO_QUEUE} waiting=${waiting} active=${counts.active ?? 0} failed=${failed} completed=${counts.completed ?? 0}`,
        checkedAt,
        latencyMs: Date.now() - t0,
      };
    } catch (err) {
      return {
        id: "bullmq",
        label: "BullMQ queues",
        status: "unavailable",
        detail: err instanceof Error ? err.message.slice(0, 120) : "queue failed",
        checkedAt,
        latencyMs: Date.now() - t0,
      };
    } finally {
      if (queue) await queue.close().catch(() => undefined);
    }
  }

  private async checkWorker(checkedAt: string): Promise<ComponentHealth> {
    const port = Number(process.env.WORKER_HEALTH_PORT ?? 4001);
    const t0 = Date.now();
    try {
      const res = await withTimeout(
        fetch(`http://127.0.0.1:${port}/health`, { cache: "no-store" }),
        CHECK_TIMEOUT_MS,
      );
      if (!res.ok) {
        return {
          id: "worker",
          label: "Video processing worker",
          status: "degraded",
          detail: `Worker health HTTP ${res.status}.`,
          checkedAt,
          latencyMs: Date.now() - t0,
        };
      }
      const body = (await res.json().catch(() => ({}))) as {
        status?: string;
        queues?: string[];
      };
      return {
        id: "worker",
        label: "Video processing worker",
        status: body.status === "ok" || res.ok ? "healthy" : "degraded",
        detail: `Worker liveness ok; job=${VIDEO_TRANSCODE_JOB}; queues=${JSON.stringify(body.queues ?? ZHARFA_VIDEO_QUEUE)}`,
        checkedAt,
        latencyMs: Date.now() - t0,
      };
    } catch {
      // Fall back to recent DB job activity — never mark healthy from stale RUNNING alone.
      const recent = await this.prisma.videoProcessingJob.findFirst({
        where: {
          OR: [
            { status: "SUCCEEDED", finishedAt: { gte: new Date(Date.now() - 24 * 3600_000) } },
            { status: "RUNNING", startedAt: { gte: new Date(Date.now() - 30 * 60_000) } },
          ],
        },
        orderBy: { updatedAt: "desc" },
      });
      if (recent?.status === "SUCCEEDED") {
        return {
          id: "worker",
          label: "Video processing worker",
          status: "degraded",
          detail: "Worker /health unreachable; last successful DB job within 24h (liveness unverified).",
          checkedAt,
          latencyMs: Date.now() - t0,
        };
      }
      return {
        id: "worker",
        label: "Video processing worker",
        status: "unavailable",
        detail: `Worker health endpoint :${port} unreachable; no recent successful job evidence.`,
        checkedAt,
        latencyMs: Date.now() - t0,
      };
    }
  }

  private async checkStorage(checkedAt: string): Promise<ComponentHealth> {
    const t0 = Date.now();
    try {
      const backend = this.storage.backendId ?? "local";
      // Probe with a non-existent key — exists() should return false without throwing.
      const exists = await withTimeout(
        this.storage.exists("master", "vod-ops-health-probe-missing"),
        CHECK_TIMEOUT_MS,
      );
      return {
        id: "storage",
        label: "Private object storage",
        status: exists === false ? "healthy" : "degraded",
        detail: `adapter=${backend}; probe exists(missing)=${String(exists)}. MinIO remains disabled unless configured.`,
        checkedAt,
        latencyMs: Date.now() - t0,
      };
    } catch (err) {
      return {
        id: "storage",
        label: "Private object storage",
        status: "unavailable",
        detail: err instanceof Error ? err.message.slice(0, 120) : "storage failed",
        checkedAt,
        latencyMs: Date.now() - t0,
      };
    }
  }

  private async checkSessionsDerived(checkedAt: string): Promise<ComponentHealth> {
    const since = new Date(Date.now() - 60 * 60_000);
    const [active, fails] = await Promise.all([
      this.prisma.playbackSession.count({
        where: {
          status: "ACTIVE",
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      }),
      this.prisma.vodOpsEvent.count({
        where: {
          category: "session",
          outcome: { in: ["FAILURE", "ERROR"] },
          createdAt: { gte: since },
        },
      }),
    ]);
    return {
      id: "playback_sessions",
      label: "Playback sessions",
      status: fails > 25 ? "degraded" : "healthy",
      detail: `active=${active}; session failures last 60m=${fails}`,
      checkedAt,
    };
  }

  private async checkAuthzDerived(checkedAt: string): Promise<ComponentHealth> {
    const since = new Date(Date.now() - 60 * 60_000);
    const denied = await this.prisma.vodOpsEvent.count({
      where: {
        category: { in: ["authz", "playback"] },
        outcome: "DENIED",
        createdAt: { gte: since },
      },
    });
    const errors = await this.prisma.vodOpsEvent.count({
      where: {
        category: { in: ["authz", "playback"] },
        outcome: { in: ["FAILURE", "ERROR"] },
        createdAt: { gte: since },
      },
    });
    return {
      id: "playback_authz",
      label: "Playback authorization",
      status: errors > 10 ? "degraded" : "healthy",
      detail: `denied(60m)=${denied}; errors(60m)=${errors}`,
      checkedAt,
    };
  }

  private async checkProgressDerived(checkedAt: string): Promise<ComponentHealth> {
    const since = new Date(Date.now() - 60 * 60_000);
    const fails = await this.prisma.vodOpsEvent.count({
      where: {
        category: "progress",
        outcome: { in: ["FAILURE", "ERROR"] },
        createdAt: { gte: since },
      },
    });
    return {
      id: "progress",
      label: "Progress persistence",
      status: fails > 15 ? "degraded" : "healthy",
      detail: `progress failures last 60m=${fails}`,
      checkedAt,
    };
  }

  private async checkDeliveryDerived(checkedAt: string): Promise<ComponentHealth> {
    const since = new Date(Date.now() - 60 * 60_000);
    const fails = await this.prisma.vodOpsEvent.count({
      where: {
        category: "delivery",
        outcome: { in: ["FAILURE", "ERROR", "DENIED"] },
        createdAt: { gte: since },
      },
    });
    return {
      id: "media_delivery",
      label: "Media delivery",
      status: fails > 30 ? "degraded" : "healthy",
      detail: `delivery failures/denials last 60m=${fails} (segment success is Redis-countered)`,
      checkedAt,
    };
  }

  private async checkKeyAuthzDerived(checkedAt: string): Promise<ComponentHealth> {
    const since = new Date(Date.now() - 60 * 60_000);
    const fails = await this.prisma.vodOpsEvent.count({
      where: {
        eventName: { startsWith: "delivery.key" },
        outcome: { in: ["FAILURE", "ERROR", "DENIED"] },
        createdAt: { gte: since },
      },
    });
    return {
      id: "key_authorization",
      label: "HLS key authorization",
      status: fails > 10 ? "degraded" : "healthy",
      detail: `key auth failures/denials last 60m=${fails}`,
      checkedAt,
    };
  }
}
