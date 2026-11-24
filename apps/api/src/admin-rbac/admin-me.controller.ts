import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import type { AuthedRequest } from "../identity/auth.guard";
import { RequireAdminMember } from "./admin-permissions.decorator";
import { AdminAuthorizationService } from "./admin-authorization.service";
import { OwnerGuard } from "./owner.guard";
import { isAdminRbacV1Enabled } from "./permission-catalog";

@Controller("admin/me")
@UseGuards(OwnerGuard)
export class AdminMeController {
  constructor(private readonly authz: AdminAuthorizationService) {}

  @Get("permissions")
  @RequireAdminMember()
  async permissions(@Req() req: AuthedRequest) {
    const snap = await this.authz.resolveSnapshot(req.user!);
    return {
      rbacEnabled: isAdminRbacV1Enabled(),
      isOwner: snap.isOwner,
      isStaff: snap.isStaff,
      permissionVersion: snap.permissionVersion,
      permissions: snap.permissions,
      roleKeys: snap.roleKeys,
    };
  }
}
