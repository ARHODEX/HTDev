import "reflect-metadata";
import { Test } from "@nestjs/testing";
import { describe, expect, it } from "vitest";
import { AppModule } from "../app.module";
import { AuthGuard } from "../identity/auth.guard";
import { RateLimitStubGuard } from "../identity/rate-limit.stub";
import { PrismaService } from "../prisma/prisma.service";
import { VodDeliveryE2EModule } from "../vod/delivery/vod-delivery.e2e-module";
import { OBJECT_STORAGE } from "../vod/storage/object-storage.module";
import { AdminAuthorizationService } from "./admin-authorization.service";
import { OwnerGuard } from "./owner.guard";

describe("RBAC dependency wiring", () => {
  for (const moduleType of [AppModule, VodDeliveryE2EModule]) {
    it(`resolves real guards in ${moduleType.name} without starting databases or workers`, async () => {
      const moduleRef = await Test.createTestingModule({ imports: [moduleType] })
        .overrideProvider(PrismaService).useValue({})
        .overrideProvider(RateLimitStubGuard).useValue({ canActivate: () => true })
        .overrideProvider(OBJECT_STORAGE).useValue({ backendId: "local" })
        .compile();
      // Compile only: onModuleInit hooks would start unrelated job workers.
      expect(moduleRef.get(OwnerGuard)).toBeInstanceOf(OwnerGuard);
      expect(moduleRef.get(AuthGuard)).toBeInstanceOf(AuthGuard);
      expect(moduleRef.get(AdminAuthorizationService)).toBeInstanceOf(AdminAuthorizationService);
      await moduleRef.close();
    });
  }
});
