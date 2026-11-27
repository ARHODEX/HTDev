import { Module, forwardRef } from "@nestjs/common";
import { AuditService } from "../admin/audit.service";
import { OwnerGuard } from "../commerce/roles.guard";
import { IdentityModule } from "../identity/identity.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { InstructorAdminController } from "./instructor-admin.controller";
import { InstructorAdminService } from "./instructor-admin.service";
import { InstructorContentController } from "./instructor-content.controller";
import { InstructorContentService } from "./instructor-content.service";
import { InstructorFinanceService } from "./instructor-finance.service";
import { InstructorGuard } from "./instructor.guard";
import { InstructorStudioController } from "./instructor-studio.controller";
import { InstructorStudioService } from "./instructor-studio.service";
import { VideoUploadController } from "../vod/upload/video-upload.controller";
import { VideoUploadService } from "../vod/upload/video-upload.service";
import { VideoUploadCleanupInterceptor } from "../vod/upload/video-upload-cleanup.interceptor";
import { VideoUploadCapacityInterceptor } from "../vod/upload/video-upload-capacity.interceptor";

import { VideoUploadGuard } from "../vod/upload/video-upload.guard";
import { VideoProcessingController } from "../vod/processing/video-processing.controller";
import { VideoProcessingService } from "../vod/processing/video-processing.service";

@Module({
  imports: [IdentityModule, forwardRef(() => NotificationsModule)],
  controllers: [
    InstructorAdminController,
    InstructorStudioController,
    InstructorContentController,
    VideoUploadController,
    VideoProcessingController,
  ],
  providers: [
    VideoUploadGuard,
    VideoUploadCleanupInterceptor,
    VideoUploadCapacityInterceptor,

    InstructorFinanceService,
    InstructorAdminService,
    InstructorStudioService,
    InstructorContentService,
    VideoUploadService,
    VideoProcessingService,
    InstructorGuard,
    OwnerGuard,
    AuditService,
  ],
  exports: [InstructorFinanceService, InstructorAdminService, InstructorGuard],
})
export class InstructorModule {}
