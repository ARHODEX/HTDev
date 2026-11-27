import { Queue, type ConnectionOptions } from "bullmq";
import { currentCorrelationId } from "@zharfa/database";
import {
  VIDEO_TRANSCODE_JOB,
  ZHARFA_VIDEO_QUEUE,
  type VideoTranscodeJobData,
} from "./video-processing.types";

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

let queueSingleton: Queue<VideoTranscodeJobData> | null = null;

export function getVideoTranscodeQueue(): Queue<VideoTranscodeJobData> {
  if (!queueSingleton) {
    queueSingleton = new Queue<VideoTranscodeJobData>(ZHARFA_VIDEO_QUEUE, {
      connection: redisConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 10_000 },
        removeOnComplete: 50,
        removeOnFail: 100,
      },
    });
  }
  return queueSingleton;
}

/**
 * Enqueue with jobId = idempotencyKey so duplicate active enqueues coalesce.
 */
export async function enqueueVideoTranscode(
  data: VideoTranscodeJobData,
): Promise<{ enqueued: boolean; jobId: string }> {
  const queue = getVideoTranscodeQueue();
  try {
    await queue.add(VIDEO_TRANSCODE_JOB, { ...data, correlationId: data.correlationId ?? currentCorrelationId() }, {
      jobId: data.idempotencyKey,
    });
    return { enqueued: true, jobId: data.idempotencyKey };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/already exists|JobId/i.test(msg)) {
      return { enqueued: false, jobId: data.idempotencyKey };
    }
    throw err;
  }
}

export async function closeVideoTranscodeQueue(): Promise<void> {
  if (queueSingleton) {
    await queueSingleton.close();
    queueSingleton = null;
  }
}
