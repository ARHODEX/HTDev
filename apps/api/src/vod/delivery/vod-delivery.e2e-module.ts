import { Module } from "@nestjs/common";
import { EntitlementModule } from "../../entitlement/entitlement.module";
import { IdentityModule } from "../../identity/identity.module";
import { PrismaModule } from "../../prisma/prisma.module";
import { ObjectStorageModule } from "../storage/object-storage.module";
import { VodModule } from "../vod.module";

/**
 * Slim Nest module for M3 HTTP E2E: real AuthGuard, SessionService,
 * VodDeliveryService, ObjectStorage (LocalObjectStorage), Prisma.
 *
 * Does not boot the full AppModule (commerce/admin/SMS side effects).
 */
@Module({
  imports: [PrismaModule, EntitlementModule, ObjectStorageModule, IdentityModule, VodModule],
})
export class VodDeliveryE2EModule {}
