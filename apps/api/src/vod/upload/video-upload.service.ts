import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  LessonReviewStatus,
  VideoAssetStatus,
  type VideoAsset,
} from "@zharfa/database";
import { PrismaService } from "../../prisma/prisma.service";
import {
  OBJECT_STORAGE,
} from "../storage/object-storage.module";
import type { ObjectStorageAdapter } from "../storage/object-storage.types";
import {
  assertVideoMasterFileHeader,
  buildMasterObjectKey,
  sanitizeOriginalFilename,
} from "./video-upload.rules";
import { inspectVideoUploadFile } from "./video-upload-file";

const INSTRUCTOR_EDITABLE: LessonReviewStatus[] = [
  LessonReviewStatus.DRAFT,
  LessonReviewStatus.REJECTED,
];

export type PublicVideoAssetDto = {
  id: string;
  courseId: string;
  lessonId: string | null;
  status: VideoAssetStatus;
  originalFilename: string | null;
  contentType: string | null;
  byteSize: string | null;
  checksumSha256: string | null;
  storageBackend: string;
  createdAt: string;
  updatedAt: string;
  /** Never expose masterObjectKey or absolute paths. */
};

/**
 * Phase 3: private master ingest only.
 * - Does not transcode, encrypt, or set Lesson.playbackProvider / activeVideoAssetId.
 * - Incomplete uploads never become the lesson's active publishable asset.
 */
@Injectable()
export class VideoUploadService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorageAdapter,
  ) {}

  private toPublic(asset: VideoAsset): PublicVideoAssetDto {
    return {
      id: asset.id,
      courseId: asset.courseId,
      lessonId: asset.lessonId,
      status: asset.status,
      originalFilename: asset.originalFilename,
      contentType: asset.contentType,
      byteSize: asset.byteSize == null ? null : asset.byteSize.toString(),
      checksumSha256: asset.checksumSha256,
      storageBackend: asset.storageBackend,
      createdAt: asset.createdAt.toISOString(),
      updatedAt: asset.updatedAt.toISOString(),
    };
  }

  async assertCourseAssignment(
    instructorProfileId: string,
    courseId: string,
  ) {
    const row = await this.prisma.courseInstructor.findUnique({
      where: {
        courseId_instructorProfileId: { courseId, instructorProfileId },
      },
    });
    if (!row) throw new ForbiddenException();
    return row;
  }

  private async assertOptionalLesson(
    instructorProfileId: string,
    courseId: string,
    lessonId: string | null | undefined,
  ) {
    if (!lessonId) return null;
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
    });
    if (!lesson || lesson.courseId !== courseId) {
      throw new BadRequestException("جلسه متعلق به این دوره نیست.");
    }
    if (lesson.submittedByProfileId !== instructorProfileId) {
      throw new ForbiddenException();
    }
    if (!INSTRUCTOR_EDITABLE.includes(lesson.reviewStatus)) {
      throw new BadRequestException(
        "فقط پیش‌نویس یا رد‌شده می‌تواند به آپلود متصل شود.",
      );
    }
    return lesson;
  }

  /**
   * Store a private master for an assigned course.
   * On success status=UPLOADED. Never sets activeVideoAssetId / DX_VOD provider.
   */
  async uploadMaster(input: {
    instructorProfileId: string;
    userId: string;
    courseId: string;
    lessonId?: string | null;
    filename?: string | null;
    contentType?: string | null;
    absoluteSourcePath: string;
  }): Promise<PublicVideoAssetDto> {
    await this.assertCourseAssignment(
      input.instructorProfileId,
      input.courseId,
    );
    await this.assertOptionalLesson(
      input.instructorProfileId,
      input.courseId,
      input.lessonId,
    );

    const inspected = await inspectVideoUploadFile(
      input.absoluteSourcePath,
    );

    const kind = assertVideoMasterFileHeader({
      contentType: input.contentType,
      filename: input.filename,
      header: inspected.header,
      byteSize: inspected.byteSize,
    });

    const originalFilename = sanitizeOriginalFilename(input.filename);

    // Reserve row first so object keys never depend on client paths.
    const asset = await this.prisma.videoAsset.create({
      data: {
        courseId: input.courseId,
        lessonId: input.lessonId ?? null,
        uploadedByUserId: input.userId,
        uploadedByProfileId: input.instructorProfileId,
        status: VideoAssetStatus.UPLOADING,
        originalFilename,
        contentType: kind.contentType,
        storageBackend: this.storage.backendId,
      },
    });

    const objectKey = buildMasterObjectKey({
      courseId: input.courseId,
      assetId: asset.id,
      ext: kind.ext,
    });

    try {
      await this.storage.putFile(
        "master",
        objectKey,
        input.absoluteSourcePath,
        kind.contentType,
      );
    } catch (err) {
      await this.prisma.videoAsset.update({
        where: { id: asset.id },
        data: {
          status: VideoAssetStatus.PROCESSING_FAILED,
          errorMessage: "UPLOAD_PUT_FAILED",
          lessonId: null,
        },
      });
      throw new BadRequestException(
        err instanceof Error && err.message === "INVALID_OBJECT_KEY"
          ? "مسیر ذخیره نامعتبر است."
          : "ذخیرهٔ فایل ناموفق بود.",
      );
    }

    // Confirm object exists before marking UPLOADED (incomplete → never publishable).
    const stored = await this.storage.stat("master", objectKey);
    if (!stored || stored.byteSize !== inspected.byteSize) {
      await this.storage.delete("master", objectKey);
      await this.prisma.videoAsset.update({
        where: { id: asset.id },
        data: {
          status: VideoAssetStatus.PROCESSING_FAILED,
          errorMessage: "UPLOAD_INCOMPLETE",
          lessonId: null,
          masterObjectKey: null,
        },
      });
      throw new BadRequestException("آپلود ناقص است؛ فایل تأیید نشد.");
    }

    const updated = await this.prisma.videoAsset.update({
      where: { id: asset.id },
      data: {
        status: VideoAssetStatus.UPLOADED,
        masterObjectKey: objectKey,
        byteSize: BigInt(inspected.byteSize),
        checksumSha256: inspected.checksumSha256,
        errorMessage: null,
      },
    });

    return this.toPublic(updated);
  }

  async getMine(
    instructorProfileId: string,
    assetId: string,
  ): Promise<PublicVideoAssetDto> {
    const asset = await this.prisma.videoAsset.findUnique({
      where: { id: assetId },
    });
    if (!asset) throw new NotFoundException();
    if (asset.uploadedByProfileId !== instructorProfileId) {
      throw new ForbiddenException();
    }
    await this.assertCourseAssignment(instructorProfileId, asset.courseId);
    return this.toPublic(asset);
  }

  async listForCourse(
    instructorProfileId: string,
    courseId: string,
  ): Promise<{ items: PublicVideoAssetDto[] }> {
    await this.assertCourseAssignment(instructorProfileId, courseId);
    const items = await this.prisma.videoAsset.findMany({
      where: {
        courseId,
        uploadedByProfileId: instructorProfileId,
        status: {
          in: [
            VideoAssetStatus.UPLOADING,
            VideoAssetStatus.UPLOADED,
            VideoAssetStatus.PROCESSING_FAILED,
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return { items: items.map((a) => this.toPublic(a)) };
  }

  /**
   * Link an UPLOADED asset to an editable draft lesson.
   * Does NOT set activeVideoAssetId or change playbackProvider (Phase 3).
   */
  async attachToDraftLesson(input: {
    instructorProfileId: string;
    assetId: string;
    lessonId: string;
  }): Promise<PublicVideoAssetDto> {
    const asset = await this.prisma.videoAsset.findUnique({
      where: { id: input.assetId },
    });
    if (!asset) throw new NotFoundException();
    if (asset.uploadedByProfileId !== input.instructorProfileId) {
      throw new ForbiddenException();
    }
    if (asset.status !== VideoAssetStatus.UPLOADED) {
      throw new BadRequestException(
        "فقط آپلود کامل‌شده قابل اتصال به جلسه است.",
      );
    }
    await this.assertCourseAssignment(
      input.instructorProfileId,
      asset.courseId,
    );
    await this.assertOptionalLesson(
      input.instructorProfileId,
      asset.courseId,
      input.lessonId,
    );

    const updated = await this.prisma.videoAsset.update({
      where: { id: asset.id },
      data: { lessonId: input.lessonId },
    });
    return this.toPublic(updated);
  }
}
