import { Module } from "@nestjs/common";
import { AdminModule } from "../admin/admin.module";
import { OwnerGuard } from "../commerce/roles.guard";
import { IdentityModule } from "../identity/identity.module";
import { PrismaModule } from "../prisma/prisma.module";
import { SystemConfigController } from "./system-config.controller";
import { SystemConfigService } from "./system-config.service";

@Module({
  imports: [PrismaModule, IdentityModule, AdminModule],
  controllers: [SystemConfigController],
  providers: [SystemConfigService, OwnerGuard],
  exports: [SystemConfigService],
})
export class SystemConfigModule {}
