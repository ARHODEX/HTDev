import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import type { InstructorAuthedRequest } from "./instructor.guard";
import { InstructorGuard } from "./instructor.guard";
import { InstructorFinanceService } from "./instructor-finance.service";
import { InstructorStudioService } from "./instructor-studio.service";

class WithdrawDto {
  @IsNumber()
  @Min(1)
  amountToman!: number;

  @IsString()
  bankAccountId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  instructorNote?: string | null;
}

class BankAccountDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  bankName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  accountHolderName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  cardNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(34)
  iban?: string | null;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

@Controller("instructor")
@UseGuards(InstructorGuard)
export class InstructorStudioController {
  constructor(
    private readonly studio: InstructorStudioService,
    private readonly finance: InstructorFinanceService,
  ) {}

  @Get("me/overview")
  overview(@Req() req: InstructorAuthedRequest): Promise<unknown> {
    return this.studio.overview(req.instructorProfileId!);
  }

  @Get("me/courses")
  courses(@Req() req: InstructorAuthedRequest) {
    return this.studio.myCourses(req.instructorProfileId!);
  }

  @Get("me/courses/:courseId")
  course(
    @Req() req: InstructorAuthedRequest,
    @Param("courseId") courseId: string,
  ): Promise<unknown> {
    return this.studio.courseCurriculum(req.instructorProfileId!, courseId);
  }

  @Get("me/wallet")
  wallet(@Req() req: InstructorAuthedRequest): Promise<unknown> {
    return this.studio.wallet(req.instructorProfileId!);
  }

  @Get("me/bank-accounts")
  bankAccounts(@Req() req: InstructorAuthedRequest) {
    return this.studio.listBankAccounts(req.instructorProfileId!);
  }

  @Post("me/bank-accounts")
  createBankAccount(
    @Req() req: InstructorAuthedRequest,
    @Body() body: BankAccountDto,
  ) {
    return this.studio.upsertBankAccount(req.instructorProfileId!, body);
  }

  @Post("me/withdrawals")
  withdraw(
    @Req() req: InstructorAuthedRequest,
    @Body() body: WithdrawDto,
  ): Promise<unknown> {
    return this.finance.requestWithdrawal({
      instructorProfileId: req.instructorProfileId!,
      bankAccountId: body.bankAccountId,
      amountToman: body.amountToman,
      instructorNote: body.instructorNote,
    });
  }
}
