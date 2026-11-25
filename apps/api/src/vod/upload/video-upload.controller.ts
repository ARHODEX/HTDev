import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  BadRequestException,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { IsOptional, IsString, MaxLength } from "class-validator";
import { memoryStorage } from "multer";
import type { InstructorAuthedRequest } from "../../instructor/instructor.guard";
import { InstructorGuard } from "../../instructor/instructor.guard";
import { VIDEO_MASTER_MAX_BYTES } from "./video-upload.rules";
import { VideoUploadService } from "./video-upload.service";
import { VideoUploadGuard } from "./video-upload.guard";

class AttachLessonDto {
  @IsString()
  @MaxLength(64)
  lessonId!: string;
}

class OptionalLessonBodyDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  lessonId?: string;
}

@Controller("instructor/me")
@UseGuards(InstructorGuard)
export class VideoUploadController {
  constructor(private readonly uploads: VideoUploadService) {}

  @Get("courses/:courseId/video-assets")
  list(
    @Req() req: InstructorAuthedRequest,
    @Param("courseId") courseId: string,
  ) {
    return this.uploads.listForCourse(req.instructorProfileId!, courseId);
  }

  @Get("video-assets/:assetId")
  getOne(
    @Req() req: InstructorAuthedRequest,
    @Param("assetId") assetId: string,
  ) {
    return this.uploads.getMine(req.instructorProfileId!, assetId);
  }

  @Post("courses/:courseId/video-assets")
  @UseGuards(VideoUploadGuard)
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: {
        fileSize: VIDEO_MASTER_MAX_BYTES,
        files: 1,
        fields: 4,
        fieldSize: 1024,
        fieldNameSize: 64,
        parts: 5,
      },
    }),
  )
  async upload(
    @Req() req: InstructorAuthedRequest,
    @Param("courseId") courseId: string,
    @UploadedFile()
    file:
      | {
          buffer: Buffer;
          mimetype?: string;
          originalname?: string;
          size: number;
        }
      | undefined,
    @Body() body: OptionalLessonBodyDto,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException("فایل ویدیو انتخاب نشده.");
    }
    return this.uploads.uploadMaster({
      instructorProfileId: req.instructorProfileId!,
      userId: req.user!.id,
      courseId,
      lessonId: body.lessonId ?? null,
      filename: file.originalname,
      contentType: file.mimetype,
      bytes: file.buffer,
    });
  }

  @Post("video-assets/:assetId/attach-lesson")
  attach(
    @Req() req: InstructorAuthedRequest,
    @Param("assetId") assetId: string,
    @Body() body: AttachLessonDto,
  ) {
    return this.uploads.attachToDraftLesson({
      instructorProfileId: req.instructorProfileId!,
      assetId,
      lessonId: body.lessonId,
    });
  }
}
