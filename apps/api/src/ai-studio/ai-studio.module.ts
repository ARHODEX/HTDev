import { Module } from "@nestjs/common";
import { OwnerGuard } from "../commerce/roles.guard";
import { IdentityModule } from "../identity/identity.module";
import { IntegrationsModule } from "../integrations/integrations.module";
import { PrismaModule } from "../prisma/prisma.module";
import { ArticleStudioService } from "./article-studio.service";
import { AssistantFabService } from "./assistant-fab.service";
import { AiStudioController } from "./ai-studio.controller";
import { AiStudioQueueService } from "./ai-studio-queue.service";
import { AiStudioService } from "./ai-studio.service";
import { AuditReadonlyService } from "./audit-readonly.service";
import { CompetitorIntelligenceService } from "./competitor-intelligence.service";
import { CourseStudioService } from "./course-studio.service";
import { GoogleSearchIntelligenceService } from "./google-search-intelligence.service";
import { PlannerService } from "./planner.service";
import { ReviewStudioService } from "./review-studio.service";
import { SeoIntelligenceService } from "./seo-intelligence.service";

@Module({
  imports: [PrismaModule, IdentityModule, IntegrationsModule],
  controllers: [AiStudioController],
  providers: [
    OwnerGuard,
    AiStudioService,
    AssistantFabService,
    AiStudioQueueService,
    ArticleStudioService,
    CourseStudioService,
    ReviewStudioService,
    PlannerService,
    AuditReadonlyService,
    CompetitorIntelligenceService,
    GoogleSearchIntelligenceService,
    SeoIntelligenceService,
  ],
  exports: [
    AiStudioService,
    AiStudioQueueService,
    ArticleStudioService,
    CourseStudioService,
    ReviewStudioService,
    PlannerService,
    AuditReadonlyService,
    CompetitorIntelligenceService,
    GoogleSearchIntelligenceService,
    SeoIntelligenceService,
  ],
})
export class AiStudioModule {}