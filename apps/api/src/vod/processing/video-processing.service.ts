import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
} from "@nestjs/common";
import {
  VideoAssetStatus,
  VideoProcessingJobStatus,
} from "@zharfa/database";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../../prisma/prisma.service";
import {
  closeVideoTranscodeQueue,
  enqueueVideoTranscode,
} from "./video-processing.queue";

const ACTIVE_JOB: VideoProcessingJobStatus[] = [
  VideoProcessingJobStatus.QUEUED,
  VideoProcessingJobStatus.RUNNING,
];

const PROCESSABLE_ASSET: VideoAssetStatus[] = [
  VideoAssetStatus.UPLOADED,
  VideoAssetStatus.PROCESSING_FAILED,
  VideoAssetStatus.READY_FOR_REVIEW,
];

/**
 * Phase 4 orchestration only: enqueue / cancel / inspect.
 * Does not run ffmpeg, set activeVideoAssetId, or flip Lesson.playbackProvider.
 * UPLOADED / READY_FOR_REVIEW ≠ playable (no encryption, no playback auth yet).
 */
@Injectable()
export class VideoProcessingService implements OnModuleDestroy {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleDestroy() {
    await closeVideoTranscodeQueue();
  }

  private async assertInstructorOwnsAsset(
    instructorProfileId: string,
    assetId: string,
  ) {
    const asset = await this.prisma.videoAsset.findUnique({
      where: { id: assetId },
    });
    if (!asset) throw new NotFoundException();
    if (asset.uploadedByProfileId !== instructorProfileId) {
      throw new ForbiddenException();
    }
    const assigned = await this.prisma.courseInstructor.findUnique({
      where: {
        courseId_instructorProfileId: {
          courseId: asset.courseId,
          instructorProfileId,
        },
      },
    });
    if (!assigned) throw new ForbiddenException();
    return asset;
  }

  async enqueueForInstructor(instructorProfileId: string, assetId: string) {
    const asset = await this.assertInstructorOwnsAsset(
      instructorProfileId,
      assetId,
    );
    return this.enqueueInternal(asset.id);
  }

  async enqueueForOwner(assetId: string) {
    const asset = await this.prisma.videoAsset.findUnique({
      where: { id: assetId },
    });
    if (!asset) throw new NotFoundException();
    return this.enqueueInternal(asset.id);
  }

  private async enqueueInternal(videoAssetId: string) {
    const asset = await this.prisma.videoAsset.findUnique({
      where: { id: videoAssetId },
    });
    if (!asset) throw new NotFoundException();
    if (!asset.masterObjectKey) {
      throw new BadRequestException("فایل Master موجود نیست.");
    }
    if (!PROCESSABLE_ASSET.includes(asset.status)) {
      throw new BadRequestException(
        `وضعیت دارایی (${asset.status}) برای پردازش مجاز نیست.`,
      );
    }

    const active = await this.prisma.videoProcessingJob.findFirst({
      where: {
        videoAssetId,
        status: { in: ACTIVE_JOB },
      },
    });
    if (active) {
      throw new BadRequestException(
        "یک پردازش فعال برای این دارایی در جریان است.",
      );
    }

    const idempotencyKey = `video-transcode:${videoAssetId}:${randomUUID()}`;
    const job = await this.prisma.videoProcessingJob.create({
      data: {
        videoAssetId,
        status: VideoProcessingJobStatus.QUEUED,
        jobName: "video-transcode",
        idempotencyKey,
        maxAttempts: 3,
      },
    });

    const { enqueued } = await enqueueVideoTranscode({
      processingJobId: job.id,
      videoAssetId,
      idempotencyKey,
    });

    return {
      jobId: job.id,
      videoAssetId,
      status: job.status,
      enqueued,
      note: "READY_FOR_REVIEW after AES-128 package still means playable=false; no student key delivery or playback auth in Phase 5.",
      playable: false as const,
      encryption: "HLS-AES-128" as const,
    };
  }

  async cancelForInstructor(instructorProfileId: string, jobId: string) {
    const job = await this.prisma.videoProcessingJob.findUnique({
      where: { id: jobId },
      include: { videoAsset: true },
    });
    if (!job) throw new NotFoundException();
    await this.assertInstructorOwnsAsset(
      instructorProfileId,
      job.videoAssetId,
    );
    return this.cancelInternal(job.id);
  }

  async cancelForOwner(jobId: string) {
    const job = await this.prisma.videoProcessingJob.findUnique({
      where: { id: jobId },
    });
    if (!job) throw new NotFoundException();
    return this.cancelInternal(job.id);
  }

  private async cancelInternal(jobId: string) {
    const job = await this.prisma.videoProcessingJob.findUnique({
      where: { id: jobId },
    });
    if (!job) throw new NotFoundException();

    if (job.status === VideoProcessingJobStatus.SUCCEEDED) {
      throw new BadRequestException("پردازش موفق قابل لغو نیست.");
    }
    if (job.status === VideoProcessingJobStatus.CANCELED) {
      return { jobId, status: job.status };
    }
    if (job.status === VideoProcessingJobStatus.FAILED) {
      return { jobId, status: job.status };
    }

    // QUEUED: cancel immediately. RUNNING: mark CANCELED; worker checks and aborts.
    const updated = await this.prisma.videoProcessingJob.update({
      where: { id: jobId },
      data: {
        status: VideoProcessingJobStatus.CANCELED,
        finishedAt: new Date(),
        lastError: "CANCELED_BY_USER",
      },
    });

    if (job.status === VideoProcessingJobStatus.QUEUED) {
      await this.prisma.videoAsset.updateMany({
        where: {
          id: job.videoAssetId,
          status: VideoAssetStatus.PROCESSING,
        },
        data: {
          status: VideoAssetStatus.UPLOADED,
          errorMessage: null,
        },
      });
    }

    return { jobId: updated.id, status: updated.status };
  }

  async getJobForInstructor(instructorProfileId: string, jobId: string) {
    const job = await this.prisma.videoProcessingJob.findUnique({
      where: { id: jobId },
      include: {
        videoAsset: {
          select: {
            id: true,
            courseId: true,
            status: true,
            uploadedByProfileId: true,
            durationSeconds: true,
            width: true,
            height: true,
          },
        },
      },
    });
    if (!job) throw new NotFoundException();
    await this.assertInstructorOwnsAsset(
      instructorProfileId,
      job.videoAssetId,
    );
    return this.toPublicJob(job);
  }

  async getJobForOwner(jobId: string) {
    const job = await this.prisma.videoProcessingJob.findUnique({
      where: { id: jobId },
      include: {
        videoAsset: {
          select: {
            id: true,
            courseId: true,
            status: true,
            uploadedByProfileId: true,
            durationSeconds: true,
            width: true,
            height: true,
          },
        },
      },
    });
    if (!job) throw new NotFoundException();
    return this.toPublicJob(job);
  }

  private toPublicJob(job: {
    id: string;
    videoAssetId: string;
    status: VideoProcessingJobStatus;
    jobName: string;
    attempts: number;
    maxAttempts: number;
    lastError: string | null;
    startedAt: Date | null;
    finishedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    videoAsset: {
      id: string;
      courseId: string;
      status: VideoAssetStatus;
      uploadedByProfileId: string | null;
      durationSeconds: unknown;
      width: number | null;
      height: number | null;
    };
  }) {
    return {
      id: job.id,
      videoAssetId: job.videoAssetId,
      status: job.status,
      jobName: job.jobName,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      lastError: job.lastError,
      startedAt: job.startedAt?.toISOString() ?? null,
      finishedAt: job.finishedAt?.toISOString() ?? null,
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
      asset: {
        id: job.videoAsset.id,
        courseId: job.videoAsset.courseId,
        status: job.videoAsset.status,
        width: job.videoAsset.width,
        height: job.videoAsset.height,
        durationSeconds:
          job.videoAsset.durationSeconds == null
            ? null
            : String(job.videoAsset.durationSeconds),
      },
      /** Explicit: encrypted package ≠ authorized playback or key delivery. */
      playable: false,
      encryption: "HLS-AES-128" as const,
    };
  }
}
