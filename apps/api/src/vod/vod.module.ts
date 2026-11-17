import { Module, forwardRef } from "@nestjs/common";
import { AdminModule } from "../admin/admin.module";
import { IdentityModule } from "../identity/identity.module";
import {
  VodDeliveryController,
  VodReviewDeliveryController,
} from "./delivery/vod-delivery.controller";
import { VodDeliveryAuthzService } from "./delivery/vod-delivery-authz.service";
import { VodDeliveryService } from "./delivery/vod-delivery.service";
import { ContentKeyAuthzService } from "./key-authz/content-key-authz.service";
import { VodEntitlementService } from "./entitlement/vod-entitlement.service";
import { VodMigrationController } from "./migration/vod-migration.controller";
import { VodMigrationService } from "./migration/vod-migration.service";
import { VodOpsModule } from "./ops/vod-ops.module";
import { PlaybackProgressController } from "./progress/playback-progress.controller";
import { PlaybackProgressService } from "./progress/playback-progress.service";
import { PlaybackSessionController } from "./session/playback-session.controller";
import { PlaybackSessionService } from "./session/playback-session.service";
import { ObjectStorageModule } from "./storage/object-storage.module";

@Module({
  imports: [
    IdentityModule,
    ObjectStorageModule,
    forwardRef(() => VodOpsModule),
    forwardRef(() => AdminModule),
  ],
  controllers: [
    PlaybackSessionController,
    VodDeliveryController,
    VodReviewDeliveryController,
    PlaybackProgressController,
    VodMigrationController,
  ],
  providers: [
    VodEntitlementService,
    PlaybackSessionService,
    ContentKeyAuthzService,
    VodDeliveryAuthzService,
    VodDeliveryService,
    PlaybackProgressService,
    VodMigrationService,
  ],
  exports: [
    VodEntitlementService,
    PlaybackSessionService,
    ContentKeyAuthzService,
    VodDeliveryAuthzService,
    VodDeliveryService,
    PlaybackProgressService,
    VodMigrationService,
  ],
})
export class VodModule {}
