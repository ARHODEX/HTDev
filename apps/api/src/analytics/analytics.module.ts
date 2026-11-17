import { Module } from "@nestjs/common";
import { OwnerGuard } from "../commerce/roles.guard";
import { IdentityModule } from "../identity/identity.module";
import { AnalyticsController } from "./analytics.controller";
import { ProductAnalyticsService } from "./analytics.service";

@Module({
  imports: [IdentityModule],
  controllers: [AnalyticsController],
  providers: [ProductAnalyticsService, OwnerGuard],
  exports: [ProductAnalyticsService],
})
export class AnalyticsModule {}
