import { Module } from "@nestjs/common";
import { OwnerGuard } from "../commerce/roles.guard";
import { IdentityModule } from "../identity/identity.module";
import { IntegrationsModule } from "../integrations/integrations.module";
import { ContentAutomationController } from "./content-automation.controller";
import { ContentAutomationService } from "./content-automation.service";

@Module({
  imports: [IdentityModule, IntegrationsModule],
  controllers: [ContentAutomationController],
  providers: [ContentAutomationService, OwnerGuard],
  exports: [ContentAutomationService],
})
export class ContentAutomationModule {}
