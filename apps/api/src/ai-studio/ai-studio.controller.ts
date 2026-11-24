import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { RequireAdminPermissions } from "../admin-rbac/admin-permissions.decorator";
import { OwnerGuard } from "../commerce/roles.guard";
import { AiStudioPlanItemStatus } from "@zharfa/database";
import { ArticleStudioService } from "./article-studio.service";
import {
  BriefDecisionDto,
  PlannerStatusDto,
  PlannerWeekDto,
  PublishArticleDto,
  ReviewRejectDto,
  RunResearchDto,
  SuggestKeywordsDto,
  TopicDto,
  UpdateAiStudioSettingsDto,
} from "./ai-studio.dto";
import { AiStudioService } from "./ai-studio.service";
import { AuditReadonlyService } from "./audit-readonly.service";
import { CourseStudioService } from "./course-studio.service";
import { PlannerService } from "./planner.service";
import { ReviewStudioService } from "./review-studio.service";

type AuthedRequest = {
  user?: { id?: string };
};

@Controller("admin/ai-studio")
@UseGuards(OwnerGuard)
export class AiStudioController {
  constructor(
    private readonly studio: AiStudioService,
    private readonly articles: ArticleStudioService,
    private readonly courses: CourseStudioService,
    private readonly review: ReviewStudioService,
    private readonly planner: PlannerService,
    private readonly audit: AuditReadonlyService,
  ) {}

  @Get("status")
  @RequireAdminPermissions("ai_studio.read")
  status() {
    return this.studio.getStatus();
  }

  @Get("settings")
  @RequireAdminPermissions("ai_studio.read")
  settings() {
    return this.studio.getSettings();
  }

  @Patch("settings")
  @RequireAdminPermissions("ai_studio.providers.manage")
  updateSettings(@Body() body: UpdateAiStudioSettingsDto) {
    return this.studio.updateSettings(body);
  }

  @Get("models")
  @RequireAdminPermissions("ai_studio.read")
  models() {
    return this.studio.listModels();
  }

  @Post("providers/xai/test")
  @RequireAdminPermissions("ai_studio.providers.manage")
  testXai(@Req() req: AuthedRequest) {
    return this.studio.testXaiConnection(req.user?.id ?? null);
  }

  @Get("jobs")
  @RequireAdminPermissions("ai_studio.read")
  jobs() {
    return this.studio.listJobs();
  }

  @Post("jobs/:id/cancel")
  @RequireAdminPermissions("ai_studio.generate")
  cancel(@Param("id") id: string, @Req() req: AuthedRequest) {
    return this.studio.cancelJob(id, req.user?.id ?? null);
  }

  @Post("jobs/:id/retry")
  @RequireAdminPermissions("ai_studio.generate")
  retry(@Param("id") id: string, @Req() req: AuthedRequest) {
    return this.studio.retryJob(id, req.user?.id ?? null);
  }

  @Get("research/allowlist")
  @RequireAdminPermissions("ai_studio.research")
  researchAllowlist() {
    return this.studio.listResearchAllowlist();
  }

  @Post("research/run")
  @RequireAdminPermissions("ai_studio.research")
  runResearch(@Body() body: RunResearchDto, @Req() req: AuthedRequest) {
    return this.studio.runResearch(req.user?.id ?? null, body);
  }

  @Post("keywords/suggest")
  @RequireAdminPermissions("ai_studio.research")
  suggestKeywords(@Body() body: SuggestKeywordsDto, @Req() req: AuthedRequest) {
    return this.studio.suggestKeywords(req.user?.id ?? null, body.topic);
  }

  // ── Article Studio ───────────────────────────────────────────

  @Post("articles/brief")
  @RequireAdminPermissions("ai_studio.generate")
  articleBrief(@Body() body: TopicDto, @Req() req: AuthedRequest) {
    return this.articles.createBrief(req.user?.id ?? null, body.topic);
  }

  @Post("articles/brief/:jobId/decide")
  @RequireAdminPermissions("ai_studio.review")
  articleBriefDecide(
    @Param("jobId") jobId: string,
    @Body() body: BriefDecisionDto,
    @Req() req: AuthedRequest,
  ) {
    return this.articles.decideBrief(
      req.user?.id ?? null,
      jobId,
      body.decision,
      body.note,
    );
  }

  @Post("articles/brief/:jobId/generate")
  @RequireAdminPermissions("ai_studio.generate")
  articleGenerate(
    @Param("jobId") jobId: string,
    @Req() req: AuthedRequest,
  ) {
    return this.articles.generateArticle(req.user?.id ?? null, jobId);
  }

  @Get("articles/jobs/:jobId")
  @RequireAdminPermissions("ai_studio.read")
  articleJob(@Param("jobId") jobId: string): Promise<unknown> {
    return this.articles.getArticleJob(jobId);
  }

  // ── Course Studio ────────────────────────────────────────────

  @Post("courses/brief")
  @RequireAdminPermissions("ai_studio.generate")
  courseBrief(@Body() body: TopicDto, @Req() req: AuthedRequest) {
    return this.courses.createBrief(req.user?.id ?? null, body.topic);
  }

  @Post("courses/brief/:jobId/decide")
  @RequireAdminPermissions("ai_studio.review")
  courseBriefDecide(
    @Param("jobId") jobId: string,
    @Body() body: BriefDecisionDto,
    @Req() req: AuthedRequest,
  ) {
    return this.courses.decideBrief(
      req.user?.id ?? null,
      jobId,
      body.decision,
      body.note,
    );
  }

  @Post("courses/brief/:jobId/architecture")
  @RequireAdminPermissions("ai_studio.generate")
  courseArchitecture(
    @Param("jobId") jobId: string,
    @Req() req: AuthedRequest,
  ) {
    return this.courses.buildArchitecture(req.user?.id ?? null, jobId);
  }

  // ── Review Studio ────────────────────────────────────────────

  @Get("review/pending")
  @RequireAdminPermissions("ai_studio.review")
  reviewPending() {
    return this.review.listPending();
  }

  @Get("review/:jobId")
  @RequireAdminPermissions("ai_studio.review")
  reviewItem(@Param("jobId") jobId: string): Promise<unknown> {
    return this.review.getReviewItem(jobId);
  }

  @Post("review/:jobId/publish-article")
  @RequireAdminPermissions("ai_studio.publish")
  publishArticle(
    @Param("jobId") jobId: string,
    @Body() body: PublishArticleDto,
    @Req() req: AuthedRequest,
  ) {
    return this.review.publishArticle(
      req.user?.id ?? null,
      jobId,
      body.contentVersionHash,
    );
  }

  @Post("review/:jobId/reject")
  @RequireAdminPermissions("ai_studio.review")
  rejectReview(
    @Param("jobId") jobId: string,
    @Body() body: ReviewRejectDto,
    @Req() req: AuthedRequest,
  ) {
    return this.review.rejectGeneration(
      req.user?.id ?? null,
      jobId,
      body.note,
    );
  }

  // ── Content Planner ──────────────────────────────────────────

  @Get("planner/week")
  @RequireAdminPermissions("ai_studio.schedule.manage")
  plannerWeek(@Query("weekStart") weekStart?: string) {
    return this.planner.getWeek(weekStart);
  }

  @Post("planner/week/generate")
  @RequireAdminPermissions("ai_studio.schedule.manage")
  plannerGenerate(@Body() body: PlannerWeekDto, @Req() req: AuthedRequest) {
    return this.planner.generateWeekPlan(req.user?.id ?? null, body.weekStart);
  }

  @Post("planner/items/:id/status")
  @RequireAdminPermissions("ai_studio.schedule.manage")
  plannerStatus(
    @Param("id") id: string,
    @Body() body: PlannerStatusDto,
    @Req() req: AuthedRequest,
  ) {
    if (
      !Object.values(AiStudioPlanItemStatus).includes(
        body.status as AiStudioPlanItemStatus,
      )
    ) {
      throw new BadRequestException("وضعیت تقویم نامعتبر است.");
    }
    return this.planner.updateItemStatus(
      req.user?.id ?? null,
      id,
      body.status as AiStudioPlanItemStatus,
    );
  }

  // ── Read-only audit ──────────────────────────────────────────

  @Post("audit/run")
  @RequireAdminPermissions("ai_studio.audit.read")
  runAudit(@Req() req: AuthedRequest) {
    return this.audit.runPublicAudit(req.user?.id ?? null);
  }
}
