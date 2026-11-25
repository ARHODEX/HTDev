import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";

import type {
  InstructorAuthedRequest,
} from "../../instructor/instructor.guard";

import { VideoUploadService } from "./video-upload.service";

@Injectable()
export class VideoUploadGuard implements CanActivate {
  constructor(
    private readonly uploads: VideoUploadService,
  ) {}

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<InstructorAuthedRequest>();

    const profileId = req.instructorProfileId;
    const userId = req.user?.id;
    const courseId = req.params?.courseId;

    if (
      typeof profileId !== "string" ||
      !profileId ||
      typeof userId !== "string" ||
      !userId ||
      typeof courseId !== "string" ||
      !courseId ||
      courseId.length > 128
    ) {
      throw new ForbiddenException();
    }

    await this.uploads.assertCourseAssignment(
      profileId,
      courseId,
    );

    return true;
  }
}
