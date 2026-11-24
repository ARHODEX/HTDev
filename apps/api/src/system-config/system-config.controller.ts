import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { OwnerGuard } from "../commerce/roles.guard";
import { RequireAdminPermissions } from "../admin-rbac/admin-permissions.decorator";
import type { AuthedRequest } from "../identity/auth.guard";
import {
  SystemConfigAuditQueryDto,
  TestSystemConfigDto,
  UpdateSystemConfigDto,
} from "./system-config.dto";
import type { ConfigCategoryId } from "./system-config.registry";
import { SystemConfigService } from "./system-config.service";

@Controller("admin/settings")
@UseGuards(OwnerGuard)
export class SystemConfigController {
  constructor(private readonly config: SystemConfigService) {}

  @Get()
  @RequireAdminPermissions("settings.read")
  overview() {
    return this.config.overview();
  }

  @Get("categories")
  @RequireAdminPermissions("settings.read")
  categories() {
    return this.config.categories();
  }

  @Get("encryption")
  @RequireAdminPermissions("settings.read")
  encryption() {
    return this.config.encryptionStatus();
  }

  @Get("entries")
  @RequireAdminPermissions("settings.read")
  list(
    @Query("category") category?: ConfigCategoryId,
    @Query("q") q?: string,
  ) {
    return this.config.listSettings({ category, q });
  }

  @Get("audit")
  @RequireAdminPermissions("settings.read")
  audit(@Query() query: SystemConfigAuditQueryDto): Promise<unknown> {
    return this.config.auditHistory(query.page, query.pageSize);
  }

  @Patch()
  @RequireAdminPermissions("settings.manage")
  update(@Req() req: AuthedRequest, @Body() body: UpdateSystemConfigDto) {
    return this.config.updateSetting(req.user?.id ?? null, body);
  }

  @Post("test")
  @RequireAdminPermissions("settings.manage")
  test(@Req() req: AuthedRequest, @Body() body: TestSystemConfigDto) {
    return this.config.testSetting(req.user?.id ?? null, body);
  }
}
