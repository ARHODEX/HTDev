import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { IsBoolean, IsInt, IsOptional, Max, Min } from "class-validator";
import { OwnerGuard } from "../commerce/roles.guard";
import { ContentAutomationService } from "./content-automation.service";

class RunNowDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3)
  limit?: number;

  @IsOptional()
  @IsBoolean()
  enqueue?: boolean;
}

@Controller()
export class ContentAutomationController {
  constructor(private readonly content: ContentAutomationService) {}

  @Get("admin/content-automation/status")
  @UseGuards(OwnerGuard)
  status(): Promise<Record<string, unknown>> {
    return this.content.status();
  }

  @Get("admin/content-automation/keywords")
  @UseGuards(OwnerGuard)
  keywords(): Promise<unknown[]> {
    return this.content.listKeywords();
  }

  @Post("admin/content-automation/run")
  @UseGuards(OwnerGuard)
  async run(@Body() body: RunNowDto): Promise<Record<string, unknown>> {
    if (body.enqueue) {
      return this.content.enqueueNow(body.limit);
    }
    return this.content.runWeeklyBatch({ limit: body.limit });
  }

  /**
   * Internal trigger (ops / future worker bridge).
   * Auth: x-internal-token === INTERNAL_SECURITY_TOKEN
   */
  @Post("internal/content/run-weekly")
  async runInternal(
    @Headers("x-internal-token") token: string | undefined,
    @Body() body: RunNowDto,
  ) {
    const expected = process.env.INTERNAL_SECURITY_TOKEN?.trim();
    if (!expected || token !== expected) {
      throw new UnauthorizedException();
    }
    return this.content.runWeeklyBatch({ limit: body.limit });
  }
}
