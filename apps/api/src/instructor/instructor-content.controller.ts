import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { OwnerGuard } from "../commerce/roles.guard";
import { RequireAdminPermissions } from "../admin-rbac/admin-permissions.decorator";
import type { AuthedRequest } from "../identity/auth.guard";
import type { InstructorAuthedRequest } from "./instructor.guard";
import { InstructorGuard } from "./instructor.guard";
import { InstructorContentService } from "./instructor-content.service";

class LessonDraftDto {
  @IsString()
  courseId!: string;

  @IsOptional()
  @IsString()
  moduleId?: string | null;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  summary?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  durationMinutes?: number | null;

  @IsOptional()
  @IsBoolean()
  isPreview?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  videoAsset?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  previewAsset?: string | null;
}

class LessonPatchDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  summary?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  durationMinutes?: number | null;

  @IsOptional()
  @IsBoolean()
  isPreview?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  videoAsset?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  previewAsset?: string | null;

  @IsOptional()
  @IsString()
  moduleId?: string | null;
}

class ReviewDto {
  @IsIn(["approve", "reject"])
  decision!: "approve" | "reject";

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewNote?: string | null;
}

@Controller()
export class InstructorContentController {
  constructor(private readonly content: InstructorContentService) {}

  @Post("instructor/me/lessons")
  @UseGuards(InstructorGuard)
  create(
    @Req() req: InstructorAuthedRequest,
    @Body() body: LessonDraftDto,
  ) {
    return this.content.createDraftLesson(req.instructorProfileId!, body);
  }

  @Patch("instructor/me/lessons/:id")
  @UseGuards(InstructorGuard)
  update(
    @Req() req: InstructorAuthedRequest,
    @Param("id") id: string,
    @Body() body: LessonPatchDto,
  ) {
    return this.content.updateDraftLesson(
      req.instructorProfileId!,
      id,
      body,
    );
  }

  @Post("instructor/me/lessons/:id/submit")
  @UseGuards(InstructorGuard)
  submit(
    @Req() req: InstructorAuthedRequest,
    @Param("id") id: string,
  ) {
    return this.content.submitLesson(req.instructorProfileId!, id);
  }

  @Get("admin/instructor-sessions")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("instructor_sessions.read")
  queue(
    @Query("q") q?: string,
    @Query("status") status?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    return this.content.listReviewQueue({
      q,
      status,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
  }

  @Get("admin/instructor-sessions/:id")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("instructor_sessions.read")
  reviewItem(@Param("id") id: string) {
    return this.content.getReviewItem(id);
  }

  @Post("admin/instructor-sessions/:id/claim")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("instructor_sessions.review")
  claim(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.content.claimForReview(req.user!.id, id);
  }

  @Post("admin/instructor-sessions/:id/review")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("instructor_sessions.review")
  review(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: ReviewDto,
  ) {
    return this.content.ownerReview(req.user!.id, id, body);
  }
}
