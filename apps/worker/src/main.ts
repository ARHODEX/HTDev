import { Queue, Worker, type ConnectionOptions } from "bullmq";
import { assertProductionEnv } from "@zharfa/config/assert-production-env";
import { PrismaClient, recordOperationalIncident, operationalTelemetry } from "@zharfa/database";
import { createServer } from "node:http";
import {
  processAccessProvisioning,
  type AccessProvisioningJobData,
} from "./access-provisioning.js";
import {
  processVideoTranscode,
  type VideoTranscodeJobData,
} from "./video-transcode/process-video-transcode.js";

assertProductionEnv("worker");

const redisUrl = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";
const healthPort = Number(process.env.WORKER_HEALTH_PORT ?? 4001);

function redisConnection(): ConnectionOptions {
  const url = new URL(redisUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}

const connection = redisConnection();
const queueName = "zharfa-jobs";
const videoQueueName = "zharfa-video";
const ACCESS_PROVISIONING_JOB = "access-provisioning";
const VIDEO_TRANSCODE_JOB = "video-transcode";

const prisma = new PrismaClient();
export const jobsQueue = new Queue(queueName, { connection });
export const videoQueue = new Queue(videoQueueName, { connection });

/** SpotPlayer / misc jobs — keep separate from heavy ffmpeg. */
const worker = new Worker(
  queueName,
  async (job) => {
    if (job.name === "health-ping") {
      return { ok: true, at: new Date().toISOString() };
    }
    if (job.name === ACCESS_PROVISIONING_JOB) {
      const data = job.data as AccessProvisioningJobData;
      const result = await processAccessProvisioning(prisma, data);
      if (result.outcome === "failed") {
        throw new Error(result.reason ?? "SpotPlayer provisioning failed");
      }
      return result;
    }
    throw new Error(`Unhandled job: ${job.name}`);
  },
  { connection },
);

/**
 * DX VOD Phase 4 — concurrency locked to 1 (approved choice).
 * Failures throw so BullMQ can retry per queue attempts (job row tracks attempts too).
 */
const videoWorker = new Worker(
  videoQueueName,
  async (job) => {
    if (job.name !== VIDEO_TRANSCODE_JOB) {
      throw new Error(`Unhandled video job: ${job.name}`);
    }
    const data = job.data as VideoTranscodeJobData;
    const result = await processVideoTranscode(prisma, data);
    if (result.outcome === "failed") {
      throw new Error(result.reason ?? "video-transcode failed");
    }
    return result;
  },
  { connection, concurrency: 1 },
);

worker.on("failed", (job) => {
  void recordOperationalIncident(prisma, { requestId: job?.data?.correlationId, service: "worker", operation: "spotplayer.job", code: "PROVISIONING_JOB_FAILED", resourceId: job?.data?.licenseId });
});
videoWorker.on("failed", (job) => {
  void recordOperationalIncident(prisma, { requestId: job?.data?.correlationId, service: "worker", operation: "vod.transcode", code: "VIDEO_JOB_FAILED", resourceId: job?.data?.videoAssetId });
});

const server = createServer((req, res) => {
  if (req.url === "/health" || req.url === "/health/") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        telemetry: operationalTelemetry(),
        service: "worker",
        status: "ok",
        queues: {
          [queueName]: ["health-ping", ACCESS_PROVISIONING_JOB],
          [videoQueueName]: [VIDEO_TRANSCODE_JOB],
        },
        videoConcurrency: 1,
        timestamp: new Date().toISOString(),
      }),
    );
    return;
  }
  res.writeHead(404, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ error: "not_found" }));
});

server.listen(healthPort, () => {
  console.log(
    `@zharfa/worker health on :${healthPort}; queues=${queueName},${videoQueueName} (video concurrency=1)`,
  );
});

async function shutdown() {
  await videoWorker.close();
  await worker.close();
  await videoQueue.close();
  await jobsQueue.close();
  await prisma.$disconnect();
  server.close();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
