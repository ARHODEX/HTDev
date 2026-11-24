import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from "@nestjs/common";
import { ArrayMaxSize, ArrayUnique, IsArray, IsIn, IsString, MaxLength, MinLength, ValidateIf } from "class-validator";
import type { AuthedRequest } from "../identity/auth.guard";
import { AdminOwnerOnly, RequireAdminPermissions } from "./admin-permissions.decorator";
import { AdminStaffService } from "./admin-staff.service";
import { OwnerGuard } from "./owner.guard";

class CreateStaffDto {
  @ValidateIf((_object, value) => value !== undefined && value !== "")
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  userId?: string;

  @ValidateIf((_object, value) => value !== undefined && value !== "")
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone?: string;

  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  roleIds!: string[];

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

class UpdateStaffDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(["ACTIVE", "DISABLED"])
  status?: "ACTIVE" | "DISABLED";

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  roleIds?: string[];

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

@Controller("admin/staff")
@UseGuards(OwnerGuard)
export class AdminStaffController {
  constructor(private readonly staff: AdminStaffService) {}

  @Get("audit")
  @RequireAdminPermissions("staff.read")
  audit() {
    return this.staff.listAudit();
  }

  @Get()
  @RequireAdminPermissions("staff.read")
  list() {
    return this.staff.list();
  }

  @Post()
  @RequireAdminPermissions("staff.manage")
  @AdminOwnerOnly()
  create(@Req() req: AuthedRequest, @Body() body: CreateStaffDto) {
    return this.staff.create(req.user!, body);
  }

  @Patch(":id")
  @RequireAdminPermissions("staff.manage")
  @AdminOwnerOnly()
  update(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpdateStaffDto,
  ) {
    return this.staff.update(req.user!, id, body);
  }
}
