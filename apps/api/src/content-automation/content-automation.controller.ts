import { verifyInternalToken } from "./internal-token";
import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { IsBoolean, IsInt, IsOptional, Max, Min } from "class-validator";
import { OwnerGuard } from "../commerce/roles.guard";
import { RequireAdminPermissions } from "../admin-rbac/admin-permissions.decorator";
import { AdminAuthorizationService } from "../admin-rbac/admin-authorization.service";
import type { AuthedRequest } from "../identity/auth.guard";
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
  constructor(
    private readonly content: ContentAutomationService,
    private readonly authz: AdminAuthorizationService,
  ) {}

  @Get("admin/content-automation/status")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("automation.read")
  status(): Promise<Record<string, unknown>> {
    return this.content.status();
  }

  @Get("admin/content-automation/keywords")
  @RequireAdminPermissions("automation.read")
  @UseGuards(OwnerGuard)
  keywords(): Promise<unknown[]> {
    return this.content.listKeywords();
  }

  @Post("admin/content-automation/run")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("automation.run")
  async run(@Body() body: RunNowDto, @Req() req: AuthedRequest): Promise<Record<string, unknown>> {
    const { autoPublish } = await this.content.resolveConfig();
    if (autoPublish) await this.authz.assertPermission(req.user!, "articles.publish");
    if (body.enqueue) {
      return this.content.enqueueNow(body.limit, autoPublish);
    }
    return this.content.runWeeklyBatch({ limit: body.limit, autoPublish });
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
    if (!verifyInternalToken(token, expected)) {
      throw new UnauthorizedException();
    }
    return this.content.runWeeklyBatch({ limit: body.limit });
  }
}
