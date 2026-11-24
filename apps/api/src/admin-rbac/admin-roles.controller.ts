import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ArrayMaxSize, ArrayUnique, IsArray, IsString, MaxLength, MinLength, ValidateIf } from "class-validator";
import type { AuthedRequest } from "../identity/auth.guard";
import { AdminOwnerOnly, RequireAdminPermissions } from "./admin-permissions.decorator";
import { AdminRolesService } from "./admin-roles.service";
import { OwnerGuard } from "./owner.guard";

class CreateRoleDto {
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  key!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nameFa!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  permissionKeys!: string[];
}

class UpdateRoleDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nameFa?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  permissionKeys?: string[];
}

@Controller("admin/roles")
@UseGuards(OwnerGuard)
export class AdminRolesController {
  constructor(private readonly roles: AdminRolesService) {}

  @Get("catalog")
  @RequireAdminPermissions("roles.read", "roles.manage")
  catalog() {
    return this.roles.listCatalog();
  }

  @Get("audit")
  @RequireAdminPermissions("roles.read", "roles.manage")
  audit() {
    return this.roles.listAudit();
  }

  @Get()
  @RequireAdminPermissions("roles.read", "roles.manage")
  list() {
    return this.roles.listRoles();
  }

  @Post()
  @RequireAdminPermissions("roles.manage")
  @AdminOwnerOnly()
  create(@Req() req: AuthedRequest, @Body() body: CreateRoleDto) {
    return this.roles.createRole(req.user!, body);
  }

  @Patch(":id")
  @RequireAdminPermissions("roles.manage")
  @AdminOwnerOnly()
  update(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpdateRoleDto,
  ) {
    return this.roles.updateRole(req.user!, id, body);
  }

  @Delete(":id")
  @RequireAdminPermissions("roles.manage")
  @AdminOwnerOnly()
  archive(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.roles.archiveRole(req.user!, id);
  }

  @Post("seed-templates")
  @RequireAdminPermissions("roles.manage")
  @AdminOwnerOnly()
  seed(@Req() req: AuthedRequest) {
    return this.roles.ensureDefaultTemplates(req.user!);
  }
}
