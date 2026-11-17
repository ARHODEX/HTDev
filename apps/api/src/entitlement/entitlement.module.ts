import { Global, Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { CourseEntitlementService } from "./course-entitlement.service";

@Global()
@Module({
  imports: [PrismaModule],
  providers: [CourseEntitlementService],
  exports: [CourseEntitlementService],
})
export class EntitlementModule {}
