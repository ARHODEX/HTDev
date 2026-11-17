import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";
import { AuthGuard, type AuthedRequest } from "../../identity/auth.guard";
import {
  RateLimitBucket,
  RateLimitStubGuard,
} from "../../identity/rate-limit.stub";
import { PlaybackProgressService } from "./playback-progress.service";

class UpsertProgressDto {
  @IsString()
  @MinLength(8)
  @MaxLength(64)
  courseId!: string;

  @IsNumber()
  positionSeconds!: number;

  /** Optimistic concurrency — omit or 0 on first write. */
  @IsOptional()
  @IsNumber()
  revision?: number;

  /** Required for DX_VOD writes. */
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(64)
  sessionId?: string;

  /** Injected by BFF only — never from browser intentionally. */
  @IsOptional()
  @IsString()
  @MinLength(20)
  @MaxLength(200)
  sessionToken?: string;

  /** Ignored if present — duration is server-authoritative. */
  @IsOptional()
  clientDurationSeconds?: unknown;

  /** Rejected — completion is server-derived. */
  @IsOptional()
  completed?: unknown;
}

@Controller("vod/progress")
@UseGuards(AuthGuard, RateLimitStubGuard)
export class PlaybackProgressController {
  constructor(private readonly progress: PlaybackProgressService) {}

  @Get("courses/:courseId/summary")
  @RateLimitBucket("vod_progress_read")
  courseSummary(
    @Req() req: AuthedRequest,
    @Param("courseId") courseId: string,
  ) {
    return this.progress.getCourseSummary(
      { userId: req.user!.id, role: req.user!.role },
      courseId,
    );
  }

  @Get("lessons/:lessonId")
  @RateLimitBucket("vod_progress_read")
  lessonProgress(
    @Req() req: AuthedRequest,
    @Param("lessonId") lessonId: string,
    @Query("courseId") courseId: string,
  ) {
    return this.progress.getLessonProgress(
      { userId: req.user!.id, role: req.user!.role },
      { courseId, lessonId },
    );
  }

  @Put("lessons/:lessonId")
  @RateLimitBucket("vod_progress_write")
  upsert(
    @Req() req: AuthedRequest,
    @Param("lessonId") lessonId: string,
    @Body() body: UpsertProgressDto,
  ) {
    if (body.completed !== undefined) {
      throw new BadRequestException(
        "وضعیت تکمیل توسط سرور تعیین می‌شود.",
      );
    }
    return this.progress.upsertLessonProgress(
      { userId: req.user!.id, role: req.user!.role },
      {
        courseId: body.courseId,
        lessonId,
        positionSeconds: body.positionSeconds,
        revision: body.revision,
        sessionId: body.sessionId,
        sessionToken: body.sessionToken,
        clientDurationSeconds: body.clientDurationSeconds,
      },
    );
  }
}
