import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { OwnerGuard } from "../commerce/roles.guard";
import { RequireAdminPermissions } from "../admin-rbac/admin-permissions.decorator";
import { SecurityEventsService } from "./security-events.service";

@Controller("admin/security")
@UseGuards(OwnerGuard)
export class SecurityController {
  constructor(private readonly security: SecurityEventsService) {}

  @Get("events")
  @RequireAdminPermissions("security.read")
  events(@Query("limit") limit?: string) {
    return this.security.recent(Number(limit) || 50);
  }

  @Get("summary")
  @RequireAdminPermissions("security.read")
  summary() {
    return this.security.summary(7);
  }
}
