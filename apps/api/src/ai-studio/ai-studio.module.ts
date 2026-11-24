import { Module } from "@nestjs/common";
import { IntegrationsModule } from "../integrations/integrations.module";
import { PrismaModule } from "../prisma/prisma.module";
import { ArticleStudioService } from "./article-studio.service";
import { AiStudioController } from "./ai-studio.controller";
import { AiStudioQueueService } from "./ai-studio-queue.service";
import { AiStudioService } from "./ai-studio.service";
import { AuditReadonlyService } from "./audit-readonly.service";
import { CourseStudioService } from "./course-studio.service";
import { PlannerService } from "./planner.service";
import { ReviewStudioService } from "./review-studio.service";

@Module({
  imports: [PrismaModule, IntegrationsModule],
  controllers: [AiStudioController],
  providers: [
    AiStudioService,
    AiStudioQueueService,
    ArticleStudioService,
    CourseStudioService,
    ReviewStudioService,
    PlannerService,
    AuditReadonlyService,
  ],
  exports: [
    AiStudioService,
    AiStudioQueueService,
    ArticleStudioService,
    CourseStudioService,
    ReviewStudioService,
    PlannerService,
    AuditReadonlyService,
  ],
})
export class AiStudioModule {}
