import {
  PrismaClient,
  VideoAssetStatus,
  VideoProcessingJobStatus,
  VideoRenditionKind,
} from "@zharfa/database";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  buildKeyObjectKey,
  generateContentKeyMaterial,
  HLS_AES128_ALGORITHM,
  wrapContentKeyMaterial,
  type ContentKeyMaterial,
} from "./content-key.js";
import { buildAes128Hls } from "./ffmpeg-hls.js";
import { probeVideoFile } from "./ffprobe.js";
import { ingestHlsPackage } from "./ingest-package.js";
import { selectLadder } from "./ladder.js";
import {
  createWorkerObjectStorage,
  type ObjectStorageAdapter,
} from "./local-storage.js";

export type VideoTranscodeJobData = {
  correlationId?: string;
  processingJobId: string;
  videoAssetId: string;
  idempotencyKey: string;
};

export type TranscodeResult = {
  outcome: "succeeded" | "canceled" | "failed" | "skipped";
  reason?: string;
};

/**
 * Phase 5 processor:
 * - Validates master via ffprobe
 * - Builds AES-128 encrypted HLS into private package storage
 * - Stores raw key under VIDEO_KEY_ROOT; wrapped metadata in VideoContentKey
 * - Never sets Lesson.activeVideoAssetId / playbackProvider
 * - Never writes public /media paths or public key endpoints
 * - READY_FOR_REVIEW ≠ playable (no student key delivery / playback auth yet)
 */
export async function processVideoTranscode(
  prisma: PrismaClient,
  data: VideoTranscodeJobData,
): Promise<TranscodeResult> {
  const job = await prisma.videoProcessingJob.findUnique({
    where: { id: data.processingJobId },
    include: { videoAsset: true },
  });
  if (!job) {
    return { outcome: "failed", reason: "JOB_NOT_FOUND" };
  }
  if (job.status === VideoProcessingJobStatus.CANCELED) {
    return { outcome: "canceled", reason: "ALREADY_CANCELED" };
  }
  if (job.status === VideoProcessingJobStatus.SUCCEEDED) {
    return { outcome: "skipped", reason: "ALREADY_SUCCEEDED" };
  }

  const asset = job.videoAsset;
  if (!asset.masterObjectKey) {
    await failJob(prisma, job.id, asset.id, "MISSING_MASTER_OBJECT");
    return { outcome: "failed", reason: "MISSING_MASTER_OBJECT" };
  }

  const otherRunning = await prisma.videoProcessingJob.findFirst({
    where: {
      videoAssetId: asset.id,
      status: VideoProcessingJobStatus.RUNNING,
      id: { not: job.id },
    },
  });
  if (otherRunning) {
    await prisma.videoProcessingJob.update({
      where: { id: job.id },
      data: {
        status: VideoProcessingJobStatus.FAILED,
        finishedAt: new Date(),
        lastError: "CONCURRENT_JOB_BLOCKED",
      },
    });
    return { outcome: "failed", reason: "CONCURRENT_JOB_BLOCKED" };
  }

  await prisma.videoProcessingJob.update({
    where: { id: job.id },
    data: {
      status: VideoProcessingJobStatus.RUNNING,
      attempts: { increment: 1 },
      startedAt: new Date(),
      lastError: null,
    },
  });
  await prisma.videoAsset.update({
    where: { id: asset.id },
    data: {
      status: VideoAssetStatus.PROCESSING,
      errorMessage: null,
    },
  });

  const shouldCancel = async () => {
    const fresh = await prisma.videoProcessingJob.findUnique({
      where: { id: job.id },
      select: { status: true },
    });
    return fresh?.status === VideoProcessingJobStatus.CANCELED;
  };

  const workRoot = await mkdtemp(path.join(os.tmpdir(), "vod-xcode-"));
  let storage: ObjectStorageAdapter | null = null;
  let versionNum = 0;
  let material: ContentKeyMaterial | null = null;
  let keyObjectKey: string | null = null;
  const packageObjectKeys: string[] = [];

  const cleanupIncomplete = async () => {
    if (!storage) return;
    for (const key of packageObjectKeys) {
      await storage.delete("package", key).catch(() => undefined);
    }
    if (keyObjectKey) {
      await storage.delete("key", keyObjectKey).catch(() => undefined);
    }
  };

  try {
    if (await shouldCancel()) {
      await restoreAfterCancel(prisma, job.id, asset.id);
      return { outcome: "canceled" };
    }

    storage = createWorkerObjectStorage();
    const masterLocal = path.join(workRoot, "source");
    await storage.materializeToFile("master", asset.masterObjectKey, masterLocal);

    const probe = await probeVideoFile(masterLocal);
    await prisma.videoAsset.update({
      where: { id: asset.id },
      data: {
        durationSeconds: probe.durationSeconds,
        width: probe.width,
        height: probe.height,
      },
    });

    if (await shouldCancel()) {
      await restoreAfterCancel(prisma, job.id, asset.id);
      return { outcome: "canceled" };
    }

    const lastVersion = await prisma.videoAssetVersion.aggregate({
      where: { videoAssetId: asset.id },
      _max: { version: true },
    });
    versionNum = (lastVersion._max.version ?? 0) + 1;

    material = generateContentKeyMaterial();
    keyObjectKey = buildKeyObjectKey({
      assetId: asset.id,
      version: versionNum,
      keyId: material.keyId,
    });

    // Persist raw key under KEY root only (never package root). Commit DB only after success.
    const keyTmp = path.join(workRoot, "store.key");
    await writeFile(keyTmp, material.key, { flag: "wx" });
    await storage.putFile("key", keyObjectKey, keyTmp);

    const ladder = selectLadder(probe.height);
    const outDir = path.join(workRoot, "hls");
    const hls = await buildAes128Hls({
      sourceAbsPath: masterLocal,
      outputDir: outDir,
      ladder,
      hasAudio: probe.hasAudio,
      material,
      workDir: workRoot,
      shouldCancel,
    });

    if (await shouldCancel()) {
      await cleanupIncomplete();
      await restoreAfterCancel(prisma, job.id, asset.id);
      return { outcome: "canceled" };
    }

    const ingested = await ingestHlsPackage({
      storage,
      courseId: asset.courseId,
      assetId: asset.id,
      version: versionNum,
      localDir: outDir,
    });
    packageObjectKeys.push(...ingested.map((o) => o.objectKey));

    // Sanity: key must not appear under package keys
    if (packageObjectKeys.some((k) => k.includes(".aes128") || k.includes("/keys/"))) {
      throw new Error("KEY_IN_PACKAGE_TREE");
    }

    const wrapped = wrapContentKeyMaterial(material);

    await prisma.$transaction(async (tx) => {
      const version = await tx.videoAssetVersion.create({
        data: {
          videoAssetId: asset.id,
          version: versionNum,
          note: `hls-aes128 ladder=${ladder.map((l) => l.name).join(",")}`,
        },
      });

      await tx.videoContentKey.create({
        data: {
          videoAssetId: asset.id,
          versionId: version.id,
          wrappedKey: wrapped,
          keyId: material!.keyId,
          algorithm: HLS_AES128_ALGORITHM,
        },
      });

      const masterObj = ingested.find(
        (o) => o.relativePath === hls.masterPlaylistRel,
      );
      if (masterObj) {
        await tx.videoRendition.create({
          data: {
            versionId: version.id,
            kind: VideoRenditionKind.MASTER,
            objectKey: masterObj.objectKey,
            storageBackend: storage!.backendId,
            contentType: masterObj.contentType,
            byteSize: BigInt(masterObj.byteSize),
          },
        });
      }

      for (const variant of hls.variants) {
        const obj = ingested.find((o) => o.relativePath === variant.playlistRel);
        if (!obj) continue;
        await tx.videoRendition.create({
          data: {
            versionId: version.id,
            kind: VideoRenditionKind.HLS_VARIANT,
            objectKey: obj.objectKey,
            storageBackend: storage!.backendId,
            height: variant.height,
            bandwidthBps: variant.bandwidthBps,
            contentType: obj.contentType,
            byteSize: BigInt(obj.byteSize),
          },
        });
      }

      await tx.videoProcessingJob.update({
        where: { id: job.id },
        data: {
          status: VideoProcessingJobStatus.SUCCEEDED,
          finishedAt: new Date(),
          lastError: null,
        },
      });

      await tx.videoAsset.update({
        where: { id: asset.id },
        data: {
          status: VideoAssetStatus.READY_FOR_REVIEW,
          errorMessage: null,
        },
      });
    });

    // Log without key material / URN / hex
    console.info(
      `[video-transcode] asset=${asset.id} job=${job.id} version=${versionNum} variants=${hls.variants.length} encrypted=AES-128 READY_FOR_REVIEW (not playable; no key delivery)`,
    );

    return { outcome: "succeeded" };
  } catch (err) {
    await cleanupIncomplete();
    const canceled = await shouldCancel();
    if (canceled) {
      await restoreAfterCancel(prisma, job.id, asset.id);
      return { outcome: "canceled" };
    }
    const reason = err instanceof Error ? err.message : "UNKNOWN";
    // Strip accidental hex blobs from error text before persistence/logs
    const safeReason = reason
      .replace(/[a-f0-9]{32,}/gi, "[redacted]")
      .replace(/urn:zharfa:vod-key:[a-f0-9]+/gi, "[redacted]")
      .slice(0, 500);
    await failJob(prisma, job.id, asset.id, safeReason);
    console.error(
      `[video-transcode] asset=${asset.id} job=${job.id} failed:`,
      safeReason,
    );
    return { outcome: "failed", reason: safeReason };
  } finally {
    await rm(workRoot, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function failJob(
  prisma: PrismaClient,
  jobId: string,
  assetId: string,
  reason: string,
) {
  await prisma.videoProcessingJob.update({
    where: { id: jobId },
    data: {
      status: VideoProcessingJobStatus.FAILED,
      finishedAt: new Date(),
      lastError: reason.slice(0, 500),
    },
  });
  await prisma.videoAsset.update({
    where: { id: assetId },
    data: {
      status: VideoAssetStatus.PROCESSING_FAILED,
      errorMessage: reason.slice(0, 500),
    },
  });
}

async function restoreAfterCancel(
  prisma: PrismaClient,
  jobId: string,
  assetId: string,
) {
  await prisma.videoProcessingJob.updateMany({
    where: {
      id: jobId,
      status: { not: VideoProcessingJobStatus.CANCELED },
    },
    data: {
      status: VideoProcessingJobStatus.CANCELED,
      finishedAt: new Date(),
      lastError: "CANCELED_BY_USER",
    },
  });
  await prisma.videoAsset.update({
    where: { id: assetId },
    data: {
      status: VideoAssetStatus.UPLOADED,
      errorMessage: null,
    },
  });
}
