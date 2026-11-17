import { Module, forwardRef } from "@nestjs/common";
import { IdentityModule } from "../identity/identity.module";
import { VodOpsModule } from "../vod/ops/vod-ops.module";
import { CatalogController } from "./catalog.controller";
import { CatalogService } from "./catalog.service";
import { PlaybackAuthzService } from "./playback-authz.service";
import { ProgressiveMediaAuthzService } from "./progressive-media-authz";

@Module({
  imports: [IdentityModule, forwardRef(() => VodOpsModule)],
  controllers: [CatalogController],
  providers: [
    CatalogService,
    PlaybackAuthzService,
    ProgressiveMediaAuthzService,
  ],
  exports: [
    CatalogService,
    PlaybackAuthzService,
    ProgressiveMediaAuthzService,
  ],
})
export class CatalogModule {}
