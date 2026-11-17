import { Module, forwardRef } from "@nestjs/common";
import { AdminModule } from "../../admin/admin.module";
import { CommerceModule } from "../../commerce/commerce.module";
import { IdentityModule } from "../../identity/identity.module";
import { ObjectStorageModule } from "../storage/object-storage.module";
import { VodOpsAlertsService } from "./vod-ops-alerts.service";
import { VodOpsController } from "./vod-ops.controller";
import { VodOpsHealthService } from "./vod-ops-health.service";
import { VodOpsRetentionScheduler } from "./vod-ops-retention.scheduler";
import { VodOpsService } from "./vod-ops.service";
import { VodOpsTelemetryService } from "./vod-ops-telemetry.service";

@Module({
  imports: [
    IdentityModule,
    CommerceModule,
    ObjectStorageModule,
    forwardRef(() => AdminModule),
  ],
  controllers: [VodOpsController],
  providers: [
    VodOpsTelemetryService,
    VodOpsHealthService,
    VodOpsAlertsService,
    VodOpsService,
    VodOpsRetentionScheduler,
  ],
  exports: [VodOpsTelemetryService],
})
export class VodOpsModule {}
