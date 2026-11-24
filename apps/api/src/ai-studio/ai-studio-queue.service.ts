import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { AiStudioJobStatus, Prisma } from "@zharfa/database";
import { parseRedisConnection } from "@zharfa/config/redis-connection";
import { Queue, Worker, type Job } from "bullmq";
import { isAiStudioV1Enabled } from "../ai/ai-router.service";
import { PrismaService } from "../prisma/prisma.service";
import { AI_STUDIO_QUEUE } from "./ai-studio.types";

export type AiStudioQueueJobName = "ai-studio-task";

export type AiStudioQueuePayload = {
  studioJobId: string;
  /** Simulated work duration for recovery/cancel tests. */
  delayMs?: number;
  /** Force failure once for retry testing. */
  failOnceKey?: string;
};

const failOnceSeen = new Set<string>();

/**
 * BullMQ-backed AI Studio job runner for cancel / retry / idempotency / recovery.
 * Heavy AI work still lives in request handlers for now; this queue owns durable
 * task lifecycle ops required by Wave 16 Gate 8.
 */
@Injectable()
export class AiStudioQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(AiStudioQueueService.name);
  private queue: Queue<AiStudioQueuePayload> | null = null;
  private worker: Worker<AiStudioQueuePayload> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    if (!isAiStudioV1Enabled()) {
      this.log.log("AI Studio queue disabled (AI_STUDIO_V1 off)");
      return;
    }
    try {
      const connection = parseRedisConnection();
      this.queue = new Queue(AI_STUDIO_QUEUE, { connection });
      this.worker = new Worker(
        AI_STUDIO_QUEUE,
        async (job) => this.process(job),
        {
          connection,
          concurrency: 1,
        },
      );
      this.worker.on("failed", (job, err) => {
        this.log.warn(
          `ai-studio queue job ${job?.id} failed: ${err.message.slice(0, 160)}`,
        );
      });
      this.log.log(`AI Studio queue ready (${AI_STUDIO_QUEUE})`);
    } catch (error) {
      this.log.error(
        `AI Studio queue init failed: ${
          error instanceof Error ? error.message : "unknown"
        }`,
      );
    }
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
  }

  isReady(): boolean {
    return Boolean(this.queue && this.worker);
  }

  /**
   * Enqueue with BullMQ jobId = idempotencyKey (or studioJobId).
   * Duplicate adds are no-ops (idempotent).
   */
  async enqueue(input: {
    studioJobId: string;
    idempotencyKey?: string;
    delayMs?: number;
    failOnceKey?: string;
    attempts?: number;
  }): Promise<{ bullJobId: string; queued: boolean }> {
    if (!this.queue) {
      throw new Error("AI Studio queue not ready");
    }
    const jobId = input.idempotencyKey || input.studioJobId;
    const existing = await this.queue.getJob(jobId);
    if (existing) {
      const state = await existing.getState();
      if (state === "completed" || state === "failed" || state === "active") {
        return { bullJobId: existing.id!, queued: false };
      }
      return { bullJobId: existing.id!, queued: false };
    }

    await this.prisma.aiStudioJob.update({
      where: { id: input.studioJobId },
      data: {
        status: AiStudioJobStatus.QUEUED,
        idempotencyKey: jobId,
      },
    });

    const job = await this.queue.add(
      "ai-studio-task",
      {
        studioJobId: input.studioJobId,
        delayMs: input.delayMs,
        failOnceKey: input.failOnceKey,
      },
      {
        jobId,
        attempts: input.attempts ?? 3,
        backoff: { type: "exponential", delay: 250 },
        removeOnComplete: 100,
        removeOnFail: 100,
      },
    );

    return { bullJobId: String(job.id), queued: true };
  }

  async cancel(studioJobId: string): Promise<{ cancelled: boolean }> {
    const row = await this.prisma.aiStudioJob.findUnique({
      where: { id: studioJobId },
    });
    if (!row) return { cancelled: false };

    const bullId = row.idempotencyKey || studioJobId;
    if (this.queue) {
      const job = await this.queue.getJob(bullId);
      if (job) {
        const state = await job.getState();
        if (state === "waiting" || state === "delayed") {
          await job.remove();
        } else if (state === "active") {
          await job.moveToFailed(new Error("cancelled"), "0", true);
        }
      }
    }

    if (
      row.status === AiStudioJobStatus.QUEUED ||
      row.status === AiStudioJobStatus.RUNNING ||
      row.status === AiStudioJobStatus.WAITING_APPROVAL
    ) {
      await this.prisma.aiStudioJob.update({
        where: { id: studioJobId },
        data: {
          status: AiStudioJobStatus.CANCELLED,
          cancelledAt: new Date(),
          completedAt: new Date(),
          errorCode: "CANCELLED",
          errorMessage: "cancelled_by_operator",
        },
      });
      return { cancelled: true };
    }
    return { cancelled: false };
  }

  async retry(studioJobId: string): Promise<{ retried: boolean; bullJobId?: string }> {
    const row = await this.prisma.aiStudioJob.findUnique({
      where: { id: studioJobId },
    });
    if (!row) return { retried: false };
    if (
      row.status !== AiStudioJobStatus.FAILED &&
      row.status !== AiStudioJobStatus.CANCELLED
    ) {
      return { retried: false };
    }

    const nextKey = `${row.idempotencyKey || studioJobId}:retry:${row.retryCount + 1}`;
    await this.prisma.aiStudioJob.update({
      where: { id: studioJobId },
      data: {
        status: AiStudioJobStatus.QUEUED,
        retryCount: { increment: 1 },
        errorCode: null,
        errorMessage: null,
        cancelledAt: null,
        completedAt: null,
        idempotencyKey: nextKey,
        progress: 0,
      },
    });

    if (!this.queue) return { retried: false };
    const job = await this.queue.add(
      "ai-studio-task",
      { studioJobId },
      {
        jobId: nextKey,
        attempts: 3,
        backoff: { type: "exponential", delay: 250 },
      },
    );
    return { retried: true, bullJobId: String(job.id) };
  }

  private async process(job: Job<AiStudioQueuePayload>) {
    const studioJobId = job.data.studioJobId;
    const row = await this.prisma.aiStudioJob.findUnique({
      where: { id: studioJobId },
    });
    if (!row) return;
    if (row.status === AiStudioJobStatus.CANCELLED) return;

    await this.prisma.aiStudioJob.update({
      where: { id: studioJobId },
      data: {
        status: AiStudioJobStatus.RUNNING,
        startedAt: row.startedAt ?? new Date(),
        progress: 20,
      },
    });

    if (job.data.failOnceKey && !failOnceSeen.has(job.data.failOnceKey)) {
      failOnceSeen.add(job.data.failOnceKey);
      throw new Error("forced_retry_failure");
    }

    const delay = Math.min(Math.max(job.data.delayMs ?? 50, 0), 5000);
    if (delay > 0) {
      await new Promise((r) => setTimeout(r, delay));
    }

    // Re-check cancel mid-flight
    const latest = await this.prisma.aiStudioJob.findUnique({
      where: { id: studioJobId },
    });
    if (!latest || latest.status === AiStudioJobStatus.CANCELLED) return;

    await this.prisma.aiStudioJob.update({
      where: { id: studioJobId },
      data: {
        status: AiStudioJobStatus.SUCCEEDED,
        progress: 100,
        completedAt: new Date(),
        resultJson: {
          queue: true,
          attemptsMade: job.attemptsMade,
          recovered: true,
        } as Prisma.InputJsonValue,
      },
    });
  }
}
