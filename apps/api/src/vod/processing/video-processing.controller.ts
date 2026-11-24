import { Controller, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import { OwnerGuard } from "../../commerce/roles.guard";
import { RequireAdminPermissions } from "../../admin-rbac/admin-permissions.decorator";
import type { InstructorAuthedRequest } from "../../instructor/instructor.guard";
import { InstructorGuard } from "../../instructor/instructor.guard";
import { VideoProcessingService } from "./video-processing.service";

@Controller()
export class VideoProcessingController {
  constructor(private readonly processing: VideoProcessingService) {}

  @Post("instructor/me/video-assets/:assetId/process")
  @UseGuards(InstructorGuard)
  enqueueMine(
    @Req() req: InstructorAuthedRequest,
    @Param("assetId") assetId: string,
  ) {
    return this.processing.enqueueForInstructor(
      req.instructorProfileId!,
      assetId,
    );
  }

  @Get("instructor/me/video-jobs/:jobId")
  @UseGuards(InstructorGuard)
  getMine(
    @Req() req: InstructorAuthedRequest,
    @Param("jobId") jobId: string,
  ) {
    return this.processing.getJobForInstructor(
      req.instructorProfileId!,
      jobId,
    );
  }

  @Post("instructor/me/video-jobs/:jobId/cancel")
  @UseGuards(InstructorGuard)
  cancelMine(
    @Req() req: InstructorAuthedRequest,
    @Param("jobId") jobId: string,
  ) {
    return this.processing.cancelForInstructor(
      req.instructorProfileId!,
      jobId,
    );
  }

  @Post("admin/video-assets/:assetId/process")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("vod.retry", "vod.manage")
  enqueueAdmin(@Param("assetId") assetId: string) {
    return this.processing.enqueueForOwner(assetId);
  }

  @Get("admin/video-jobs/:jobId")
  @RequireAdminPermissions("vod.read")
  @UseGuards(OwnerGuard)
  getAdmin(@Param("jobId") jobId: string) {
    return this.processing.getJobForOwner(jobId);
  }

  @Post("admin/video-jobs/:jobId/cancel")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("vod.manage")
  cancelAdmin(@Param("jobId") jobId: string) {
    return this.processing.cancelForOwner(jobId);
  }
}
