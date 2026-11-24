import { Global, Module } from "@nestjs/common";
import { IdentityModule } from "../identity/identity.module";
import { PrismaModule } from "../prisma/prisma.module";
import { AdminAuthorizationModule } from "./admin-authorization.module";
import { AdminMeController } from "./admin-me.controller";
import { AdminRolesController } from "./admin-roles.controller";
import { AdminRolesService } from "./admin-roles.service";
import { AdminStaffController } from "./admin-staff.controller";
import { AdminStaffService } from "./admin-staff.service";
import { OwnerGuard } from "./owner.guard";

@Global()
@Module({
  imports: [PrismaModule, IdentityModule, AdminAuthorizationModule],
  controllers: [AdminMeController, AdminStaffController, AdminRolesController],
  providers: [
    AdminStaffService,
    AdminRolesService,
    OwnerGuard,
  ],
  exports: [AdminAuthorizationModule, OwnerGuard],
})
export class AdminRbacModule {}
