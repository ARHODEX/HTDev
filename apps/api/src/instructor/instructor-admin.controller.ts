import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { InstructorProfileStatus } from "@zharfa/database";
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator";
import { OwnerGuard } from "../commerce/roles.guard";
import type { AuthedRequest } from "../identity/auth.guard";
import { InstructorAdminService } from "./instructor-admin.service";
import { InstructorFinanceService } from "./instructor-finance.service";

class CreateInstructorDto {
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  publicName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  email?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  bio?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000)
  commissionBps?: number;

  @IsOptional()
  @IsBoolean()
  publicProfileVisible?: boolean;
}

class UpdateInstructorDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  publicName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  bio?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  avatarAsset?: string | null;

  @IsOptional()
  @IsBoolean()
  publicProfileVisible?: boolean;

  @IsOptional()
  @IsIn(Object.values(InstructorProfileStatus))
  status?: InstructorProfileStatus;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000)
  commissionBps?: number;
}

class AssignCourseDto {
  @IsString()
  courseId!: string;

  @IsString()
  instructorProfileId!: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsBoolean()
  syncDisplayName?: boolean;
}

class WithdrawalOwnerDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  ownerNote?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  transferReference?: string;
}

@Controller("admin/instructors")
@UseGuards(OwnerGuard)
export class InstructorAdminController {
  constructor(
    private readonly instructors: InstructorAdminService,
    private readonly finance: InstructorFinanceService,
  ) {}

  @Get()
  list(
    @Query("q") q?: string,
    @Query("status") status?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sortBy") sortBy?: string,
    @Query("sortDir") sortDir?: string,
  ) {
    return this.instructors.list({
      q,
      status,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
      sortBy: sortBy as "createdAt" | "publicName" | "commissionBps" | undefined,
      sortDir: sortDir === "asc" ? "asc" : sortDir === "desc" ? "desc" : undefined,
    });
  }

  @Get("options")
  options() {
    return this.instructors.listProfilesForSelect();
  }

  @Get("withdrawals")
  listWithdrawals(
    @Query("status") status?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    return this.instructors.listWithdrawals({
      status,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
  }

  @Get(":id")
  get(@Param("id") id: string): Promise<unknown> {
    return this.instructors.get(id);
  }

  @Post()
  create(
    @Req() req: AuthedRequest,
    @Body() body: CreateInstructorDto,
  ): Promise<unknown> {
    return this.instructors.createOrLink(req.user!.id, body);
  }

  @Patch(":id")
  update(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpdateInstructorDto,
  ): Promise<unknown> {
    return this.instructors.updateProfile(req.user!.id, id, body);
  }

  @Post("assignments")
  assign(@Req() req: AuthedRequest, @Body() body: AssignCourseDto) {
    return this.instructors.assignCourse(req.user!.id, body);
  }

  @Delete("assignments/:courseId/:instructorProfileId")
  unassign(
    @Req() req: AuthedRequest,
    @Param("courseId") courseId: string,
    @Param("instructorProfileId") instructorProfileId: string,
  ) {
    return this.instructors.unassignCourse(
      req.user!.id,
      courseId,
      instructorProfileId,
    );
  }

  @Post("withdrawals/:id/approve")
  approveWithdrawal(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: WithdrawalOwnerDto,
  ): Promise<unknown> {
    return this.finance.approveWithdrawal({
      withdrawalId: id,
      ownerUserId: req.user!.id,
      ownerNote: body.ownerNote,
    });
  }

  @Post("withdrawals/:id/reject")
  rejectWithdrawal(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: WithdrawalOwnerDto,
  ): Promise<unknown> {
    return this.finance.rejectWithdrawal({
      withdrawalId: id,
      ownerUserId: req.user!.id,
      ownerNote: body.ownerNote,
    });
  }

  @Post("withdrawals/:id/mark-paid")
  markPaid(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: WithdrawalOwnerDto,
  ): Promise<unknown> {
    return this.finance.markWithdrawalPaid({
      withdrawalId: id,
      ownerUserId: req.user!.id,
      transferReference: body.transferReference ?? "",
      ownerNote: body.ownerNote,
    });
  }
}
