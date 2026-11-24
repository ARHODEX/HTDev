import { Global, Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { AdminAuthorizationService } from "./admin-authorization.service";

/** Core authorization has no identity dependency, so feature modules can reuse OwnerGuard. */
@Global()
@Module({
  imports: [PrismaModule],
  providers: [AdminAuthorizationService],
  exports: [AdminAuthorizationService],
})
export class AdminAuthorizationModule {}
