import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { OwnerGuard } from "../commerce/roles.guard";
import { RequireAdminPermissions } from "../admin-rbac/admin-permissions.decorator";
import type { AuthedRequest } from "../identity/auth.guard";
import { SeoAnalyzeDto, SeoDecisionDto, SeoSuggestDto } from "./seo.dto";
import { SeoService } from "./seo.service";

@Controller("admin/seo")
@UseGuards(OwnerGuard)
export class SeoController {
  constructor(private readonly seo: SeoService) {}

  @Get("overview")
  @RequireAdminPermissions("seo.read")
  overview() {
    return this.seo.overview();
  }

  @Get("content-audit")
  @RequireAdminPermissions("seo.read")
  contentAudit() {
    return this.seo.contentAudit();
  }

  @Get("ai-status")
  @RequireAdminPermissions("seo.read")
  aiStatus() {
    return this.seo.aiStatus();
  }

  @Post("analyze")
  @RequireAdminPermissions("seo.manage")
  analyze(@Body() body: SeoAnalyzeDto) {
    return this.seo.analyze(body);
  }

  @Post("suggest")
  @RequireAdminPermissions("seo.manage")
  suggest(@Req() req: AuthedRequest, @Body() body: SeoSuggestDto) {
    return this.seo.suggest(req.user!.id, body);
  }

  @Post("decision")
  @RequireAdminPermissions("seo.manage")
  decision(@Req() req: AuthedRequest, @Body() body: SeoDecisionDto) {
    return this.seo.logDecision(req.user!.id, body);
  }
}
