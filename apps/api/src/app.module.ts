import { APP_FILTER } from "@nestjs/core";
import { ApplicationExceptionFilter } from "./errors/application-exception.filter";
import { Module, type MiddlewareConsumer, type NestModule } from "@nestjs/common";
import { correlationId, withCorrelation } from "@zharfa/database";
import { trustedCorrelation } from "@zharfa/config/client-ip";
import type { Request, Response, NextFunction } from "express";
import { HealthController } from "./health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { IdentityModule } from "./identity/identity.module";
import { CatalogModule } from "./catalog/catalog.module";
import { CommerceModule } from "./commerce/commerce.module";
import { SpotPlayerModule } from "./spotplayer/spotplayer.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { TicketsModule } from "./tickets/tickets.module";
import { AdminModule } from "./admin/admin.module";
import { AdminRbacModule } from "./admin-rbac/admin-rbac.module";
import { InstructorModule } from "./instructor/instructor.module";
import { IntegrationsModule } from "./integrations/integrations.module";
import { SeoModule } from "./seo/seo.module";
import { SecurityModule } from "./security/security.module";
import { AnalyticsModule } from "./analytics/analytics.module";
import { ObjectStorageModule } from "./vod/storage/object-storage.module";
import { VodModule } from "./vod/vod.module";
import { VodOpsModule } from "./vod/ops/vod-ops.module";
import { ContentAutomationModule } from "./content-automation/content-automation.module";
import { SystemConfigModule } from "./system-config/system-config.module";
import { EntitlementModule } from "./entitlement/entitlement.module";
import { AiStudioModule } from "./ai-studio/ai-studio.module";

@Module({
  imports: [
    PrismaModule,
    EntitlementModule,
    ObjectStorageModule,
    IdentityModule,
    AdminRbacModule,
    CatalogModule,
    CommerceModule,
    SpotPlayerModule,
    NotificationsModule,
    TicketsModule,
    AdminModule,
    InstructorModule,
    IntegrationsModule,
    SeoModule,
    SecurityModule,
    AnalyticsModule,
    VodModule,
    VodOpsModule,
    ContentAutomationModule,
    SystemConfigModule,
    AiStudioModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_FILTER, useClass: ApplicationExceptionFilter }],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply((req: Request, res: Response, next: NextFunction) => {
      const id = correlationId(trustedCorrelation(req.headers));
      res.setHeader("X-Request-ID", id);
      withCorrelation(id, next);
    }).forRoutes("*");
  }
}
