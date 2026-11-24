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
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";
import { OwnerGuard } from "../../commerce/roles.guard";
import { RequireAdminPermissions } from "../../admin-rbac/admin-permissions.decorator";
import type { AuthedRequest } from "../../identity/auth.guard";
import { VodMigrationService } from "./vod-migration.service";

class ReviewAssetDto {
  @IsIn(["approve", "reject", "publish"])
  decision!: "approve" | "reject" | "publish";

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewNote?: string;
}

class CutoverDto {
  @IsString()
  @MinLength(8)
  @MaxLength(64)
  videoAssetId!: string;

  @IsBoolean()
  confirm!: boolean;
}

class ConfirmDto {
  @IsBoolean()
  confirm!: boolean;
}

@Controller("admin/vod-migration")
@UseGuards(OwnerGuard)
export class VodMigrationController {
  constructor(private readonly migration: VodMigrationService) {}

  @Get("inventory")
  @RequireAdminPermissions("vod.migration.read", "vod.migration.review")
  inventory(
    @Query("courseId") courseId?: string,
    @Query("courseSlug") courseSlug?: string,
  ) {
    return this.migration.inventory({ courseId, courseSlug });
  }

  @Get("lessons/:lessonId/readiness")
  @RequireAdminPermissions("vod.migration.read", "vod.migration.review")
  readiness(@Param("lessonId") lessonId: string) {
    return this.migration.readiness(lessonId);
  }

  @Patch("video-assets/:assetId/review")
  @RequireAdminPermissions("vod.migration.review")
  review(
    @Req() req: AuthedRequest,
    @Param("assetId") assetId: string,
    @Body() body: ReviewAssetDto,
  ) {
    return this.migration.reviewAsset({
      assetId,
      decision: body.decision,
      reviewNote: body.reviewNote,
      actorId: req.user?.id ?? null,
    });
  }

  @Post("lessons/:lessonId/cutover")
  @RequireAdminPermissions("vod.migration.cutover")
  cutover(
    @Req() req: AuthedRequest,
    @Param("lessonId") lessonId: string,
    @Body() body: CutoverDto,
  ) {
    return this.migration.cutover({
      lessonId,
      videoAssetId: body.videoAssetId,
      confirm: body.confirm,
      actorId: req.user?.id ?? null,
    });
  }

  @Post("lessons/:lessonId/rollback")
  @RequireAdminPermissions("vod.migration.rollback")
  rollback(
    @Req() req: AuthedRequest,
    @Param("lessonId") lessonId: string,
    @Body() body: ConfirmDto,
  ) {
    return this.migration.rollback({
      lessonId,
      confirm: body.confirm,
      actorId: req.user?.id ?? null,
    });
  }
}
