import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { CoursePublicationStatus, OrderStatus, UserRole } from "@zharfa/database";
import {
  AdminOwnerOnly,
  RequireAdminMember,
  RequireAdminPermissions,
} from "../admin-rbac/admin-permissions.decorator";
import { AdminAuthorizationService } from "../admin-rbac/admin-authorization.service";
import { isAdminRbacV1Enabled } from "../admin-rbac/permission-catalog";
import type { AuthedRequest } from "../identity/auth.guard";
import { OwnerGuard } from "../commerce/roles.guard";
import { CommerceService } from "../commerce/commerce.service";
import { UpdateGatewaySettingDto } from "../commerce/dto/gateway-settings.dto";
import { AdminService } from "./admin.service";
import { operationalTelemetry } from "@zharfa/database";
import { AnalyticsService } from "./analytics.service";
import { AuditService } from "./audit.service";
import {
  AdminArticlesQueryDto,
  AdminCatalogListQueryDto,
  AdminCustomersQueryDto,
  AdminCourseListQueryDto,
  AdminListQueryDto,
  AdminOrdersQueryDto,
  AdminTransactionsQueryDto,
  AnalyticsQueryDto,
  UpdateCustomerDto,
  UpdateFooterCmsDto,
  UpdateHomeCmsDto,
  UpdatePathsCmsDto,
  TopicRelationDto,
  UpsertArticleDto,
  UpsertCategoryDto,
  UpsertCouponDto,
  UpsertCourseDto,
  CreatePathStepDto,
  UpsertFaqDto,
  UpsertCoursePurchaseNoteDto,
  CoursePurchaseNotesQueryDto,
  UpsertLearningPathDto,
  UpsertLessonDto,
  UpsertModuleDto,
  UpsertTopicDto,
  SpotPlayerReconcileDto,
  UpdateOrderStatusDto,
  UpdatePathStepDto,
} from "./dto/admin.dto";

/**
 * Admin surface. Flag-off: OWNER-only via OwnerGuard.
 * Flag-on: OWNER bypass or STAFF + method permissions (fail-closed).
 */
@Controller("admin")
@UseGuards(OwnerGuard)
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly analytics: AnalyticsService,
    private readonly audit: AuditService,
    private readonly commerce: CommerceService,
    private readonly authz: AdminAuthorizationService,
  ) {}

  private async assertPublishIfNeeded(
    user: NonNullable<AuthedRequest["user"]>,
    permission: "courses.publish" | "articles.publish",
    providedKeys: string[],
    body: { publicationStatus?: CoursePublicationStatus; published?: boolean },
  ) {
    if (!isAdminRbacV1Enabled() || user.role === UserRole.OWNER) return;
    const touchesPublish =
      providedKeys.includes("publicationStatus") ||
      providedKeys.includes("published") ||
      body.publicationStatus === CoursePublicationStatus.PUBLISHED ||
      body.published === true;
    if (touchesPublish) {
      await this.authz.assertPermission(user, permission);
    }
  }

  @Get("analytics/dashboard")
  @RequireAdminPermissions("dashboard.read")
  async dashboard(@Query() query: AnalyticsQueryDto, @Req() req: AuthedRequest) {
    const result = await this.analytics.dashboard(query);
    if (await this.authz.hasPermission(req.user!, "analytics.revenue.read")) return result;
    return {
      ...result,
      summary: { ...result.summary, revenueToman: null },
      series: { ...result.series, revenueByDay: [] },
      revenueRedacted: true,
    };
  }

  @Get("analytics/courses")
  @RequireAdminPermissions("analytics.read")
  async coursePerformance(@Query() query: AnalyticsQueryDto, @Req() req: AuthedRequest) {
    const result = await this.analytics.coursePerformance(query);
    if (await this.authz.hasPermission(req.user!, "analytics.revenue.read")) return result;
    return {
      ...result,
      summary: { ...result.summary, revenueToman: null },
      items: result.items.map((item) => ({ ...item, revenueToman: null })),
      recentPurchases: result.recentPurchases.map((item) => ({ ...item, amountToman: null })),
      revenueRedacted: true,
    };
  }

  @Get("analytics/revenue")
  @RequireAdminPermissions("analytics.revenue.read")
  revenue(@Query() query: AnalyticsQueryDto) {
    return this.analytics.revenue(query);
  }

  @Get("nav-badges")
  @RequireAdminMember()
  async navBadges(@Req() req: AuthedRequest) {
    const badges = await this.analytics.navBadges();
    if (!isAdminRbacV1Enabled() || req.user!.role === UserRole.OWNER) {
      return badges;
    }
    const snap = await this.authz.resolveSnapshot(req.user!);
    const raw = bookmarksAsRecord(badges);
    const inner = (raw.badges ?? raw) as Record<string, number>;
    const map: Record<string, string> = {
      "/admin/tickets": "tickets.read",
      "/admin/orders": "orders.read",
      "/admin/spotplayer": "spotplayer.read",
      "/admin/instructor-sessions": "instructor_sessions.read",
      "/admin/settlements": "instructor_withdrawals.manage",
      "/admin/vod-ops": "vod.read",
    };
    const filtered: Record<string, number> = {};
    for (const [key, value] of Object.entries(inner)) {
      const perm = map[key];
      if (perm && snap.permissions.includes(perm)) {
        filtered[key] = Number(value) || 0;
      }
    }
    return { badges: filtered };
  }

  @Get("activity")
  @RequireAdminPermissions("activity.read")
  activity(
    @Query()
    query: AdminListQueryDto & {
      entityType?: string;
      entityId?: string;
      action?: string;
      from?: string;
      to?: string;
    },
  ): Promise<{
    items: Array<{
      id: string;
      actorKind: string;
      action: string;
      entityType: string;
      entityId: string | null;
      summary: string;
      metadata: unknown;
      createdAt: string;
      actor: {
        id: string;
        username: string;
        displayName: string;
        role: string;
      } | null;
    }>;
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  }> {
    return this.audit.list(query);
  }

  @AdminOwnerOnly()
  @Get("diagnostics")
  async diagnostics() {
    return { telemetry: operationalTelemetry(), payments: await this.admin.paymentReconciliationInventory(), trustedEdgeConfigured: (process.env.INTERNAL_PROXY_SECRET?.length ?? 0) >= 32, proxyDeploymentVerified: false };
  }

  // Courses
  @Get("courses")
  @RequireAdminPermissions("courses.read")
  courses(@Query() query: AdminCourseListQueryDto) {
    return this.admin.listCourses(query);
  }

  @Get("courses/:id")
  @RequireAdminPermissions("courses.read")
  course(@Param("id") id: string) {
    return this.admin.getCourse(id);
  }

  @Post("courses")
  @RequireAdminPermissions("courses.write")
  async createCourse(@Req() req: AuthedRequest, @Body() body: UpsertCourseDto) {
    const keys = Object.keys((req.body ?? {}) as object);
    await this.assertPublishIfNeeded(req.user!, "courses.publish", keys, body);
    return this.admin.upsertCourse(req.user!.id, body, undefined, keys);
  }

  @Patch("courses/:id")
  @RequireAdminPermissions("courses.write")
  async updateCourse(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpsertCourseDto,
  ) {
    const keys = Object.keys((req.body ?? {}) as object);
    await this.assertPublishIfNeeded(req.user!, "courses.publish", keys, body);
    return this.admin.upsertCourse(req.user!.id, body, id, keys);
  }

  @Delete("courses/:id")
  @RequireAdminPermissions("courses.delete")
  removeCourse(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.admin.deleteCourse(req.user!.id, id);
  }

  @Post("courses/:id/modules")
  @RequireAdminPermissions("courses.write")
  createModule(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpsertModuleDto,
  ) {
    return this.admin.upsertModule(req.user!.id, id, body);
  }

  @Patch("modules/:id")
  @RequireAdminPermissions("courses.write")
  updateModule(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpsertModuleDto,
  ) {
    return this.admin.patchModule(req.user!.id, id, body);
  }

  @Delete("modules/:id")
  @RequireAdminPermissions("courses.write")
  deleteModule(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.admin.deleteModule(req.user!.id, id);
  }

  @Post("courses/:id/lessons")
  @RequireAdminPermissions("courses.write")
  createLesson(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpsertLessonDto,
  ) {
    return this.admin.upsertLesson(req.user!.id, id, body);
  }

  @Patch("lessons/:id")
  @RequireAdminPermissions("courses.write")
  updateLesson(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpsertLessonDto,
  ) {
    return this.admin.patchLesson(req.user!.id, id, body);
  }

  @Delete("lessons/:id")
  @RequireAdminPermissions("courses.write")
  deleteLesson(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.admin.deleteLesson(req.user!.id, id);
  }

  // Categories
  @Get("categories")
  @RequireAdminPermissions("categories.read")
  categories(@Query() query: AdminCatalogListQueryDto) {
    return this.admin.listCategories(query);
  }

  @Post("categories")
  @RequireAdminPermissions("categories.manage")
  createCategory(@Req() req: AuthedRequest, @Body() body: UpsertCategoryDto) {
    return this.admin.upsertCategory(req.user!.id, body);
  }

  @Get("categories/:id")
  @RequireAdminPermissions("categories.read")
  category(@Param("id") id: string) {
    return this.admin.getCategory(id);
  }

  @Patch("categories/:id")
  @RequireAdminPermissions("categories.manage")
  updateCategory(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpsertCategoryDto,
  ) {
    return this.admin.upsertCategory(req.user!.id, body, id);
  }

  @Delete("categories/:id")
  @RequireAdminPermissions("categories.manage")
  removeCategory(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.admin.deleteCategory(req.user!.id, id);
  }

  // Topics
  @Get("topics")
  @RequireAdminPermissions("topics.read")
  topics(@Query() query: AdminListQueryDto & { status?: string }) {
    return this.admin.listTopics(query);
  }

  @Get("topics/:id")
  @RequireAdminPermissions("topics.read")
  topic(@Param("id") id: string) {
    return this.admin.getTopic(id);
  }

  @Post("topics")
  @RequireAdminPermissions("topics.manage")
  createTopic(@Req() req: AuthedRequest, @Body() body: UpsertTopicDto) {
    return this.admin.upsertTopic(
      req.user!.id,
      body,
      undefined,
      Object.keys((req.body ?? {}) as object),
    );
  }

  @Patch("topics/:id")
  @RequireAdminPermissions("topics.manage")
  updateTopic(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpsertTopicDto,
  ) {
    return this.admin.upsertTopic(
      req.user!.id,
      body,
      id,
      Object.keys((req.body ?? {}) as object),
    );
  }

  @Delete("topics/:id")
  @RequireAdminPermissions("topics.manage")
  removeTopic(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.admin.deleteTopic(req.user!.id, id);
  }

  @Post("topics/:id/relations")
  @RequireAdminPermissions("topics.manage")
  addTopicRelation(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: TopicRelationDto,
  ) {
    return this.admin.addTopicRelation(req.user!.id, id, body);
  }

  @Delete("topic-relations/:relationId")
  @RequireAdminPermissions("topics.manage")
  removeTopicRelation(
    @Req() req: AuthedRequest,
    @Param("relationId") relationId: string,
  ) {
    return this.admin.removeTopicRelation(req.user!.id, relationId);
  }

  // Orders
  @Get("orders")
  @RequireAdminPermissions("orders.read")
  orders(@Query() query: AdminOrdersQueryDto) {
    return this.admin.listOrders(query);
  }

  @Get("transactions")
  @RequireAdminPermissions("transactions.read")
  transactions(@Query() query: AdminTransactionsQueryDto) {
    return this.admin.listTransactions(query);
  }

  @Get("orders/:id")
  @RequireAdminPermissions("orders.read")
  order(@Param("id") id: string): Promise<unknown> {
    return this.admin.getOrder(id);
  }

  @Patch("orders/:id")
  @RequireAdminPermissions("orders.update", "orders.refund")
  async updateOrder(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpdateOrderStatusDto,
  ): Promise<unknown> {
    const user = req.user!;
    if (isAdminRbacV1Enabled() && user.role !== UserRole.OWNER) {
      if (body.status === OrderStatus.REFUNDED) {
        await this.authz.assertPermission(user, "orders.refund");
      } else if (body.status === OrderStatus.PAID) {
        // Manual PAID is entitlement-sensitive — OWNER-only when RBAC on.
        throw new ForbiddenException({
          code: "OWNER_ONLY",
          message: "Manual transition to PAID is OWNER-only",
        });
      } else {
        await this.authz.assertPermission(user, "orders.update");
      }
    }
    return this.admin.updateOrderStatus(user.id, id, body.status);
  }

  @Post("orders/:id/retry-license")
  @RequireAdminPermissions("spotplayer.retry")
  retryOrderLicense(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
  ): Promise<unknown> {
    return this.admin.retryOrderLicense(req.user!.id, id);
  }

  @Post("spotplayer-licenses/:id/reconcile")
  @RequireAdminPermissions("spotplayer.reconcile")
  reconcileSpotPlayerLicense(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: SpotPlayerReconcileDto,
  ) {
    return this.admin.reconcileSpotPlayerLicense(req.user!.id, id, body);
  }

  // Customers
  @Get("customers")
  @RequireAdminPermissions("customers.read")
  customers(@Query() query: AdminCustomersQueryDto) {
    return this.admin.listCustomers(query);
  }

  @Get("customers/:id")
  @RequireAdminPermissions("customers.read")
  customer(@Param("id") id: string) {
    return this.admin.getCustomer(id);
  }

  @Patch("customers/:id")
  @RequireAdminPermissions("customers.manage")
  updateCustomer(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpdateCustomerDto,
  ) {
    return this.admin.updateCustomer(req.user!.id, id, body);
  }

  // Coupons
  @Get("coupons")
  @RequireAdminPermissions("coupons.read")
  coupons(@Query() query: AdminCatalogListQueryDto) {
    return this.admin.listCoupons(query);
  }

  @Get("coupons/:id")
  @RequireAdminPermissions("coupons.read")
  coupon(@Param("id") id: string) {
    return this.admin.getCoupon(id);
  }

  @Post("coupons")
  @RequireAdminPermissions("coupons.manage")
  createCoupon(@Req() req: AuthedRequest, @Body() body: UpsertCouponDto) {
    return this.admin.upsertCoupon(req.user!.id, body);
  }

  @Patch("coupons/:id")
  @RequireAdminPermissions("coupons.manage")
  updateCoupon(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpsertCouponDto,
  ) {
    return this.admin.upsertCoupon(req.user!.id, body, id);
  }

  @Delete("coupons/:id")
  @RequireAdminPermissions("coupons.manage")
  removeCoupon(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.admin.deleteCoupon(req.user!.id, id);
  }

  // Payment gateway settings
  @Get("payments/gateways")
  @RequireAdminPermissions("payments.read", "payments.settings.manage")
  gateways() {
    return this.commerce.listGatewaySettings();
  }

  @Patch("payments/gateways")
  @RequireAdminPermissions("payments.settings.manage")
  updateGateway(
    @Req() req: AuthedRequest,
    @Body() body: UpdateGatewaySettingDto,
  ) {
    return this.commerce.updateGatewaySetting(body).then(async (result) => {
      await this.audit.record({
        actorId: req.user!.id,
        action: "payment.gateway.update",
        entityType: "PaymentGatewaySetting",
        entityId: body.provider,
        summary: `به‌روزرسانی درگاه ${body.provider}`,
        metadata: {
          technicalEnabled: body.technicalEnabled,
          checkoutVisible: body.checkoutVisible,
          isDefault: body.isDefault,
          sandboxMode: body.sandboxMode,
        },
      });
      return result;
    });
  }

  // Journal
  @Get("articles")
  @RequireAdminPermissions("articles.read")
  articles(@Query() query: AdminArticlesQueryDto) {
    return this.admin.listArticles(query);
  }

  @Get("articles/:id")
  @RequireAdminPermissions("articles.read")
  article(@Param("id") id: string) {
    return this.admin.getArticle(id);
  }

  @Post("articles")
  @RequireAdminPermissions("articles.write")
  async createArticle(@Req() req: AuthedRequest, @Body() body: UpsertArticleDto) {
    const keys = Object.keys((req.body ?? {}) as object);
    await this.assertPublishIfNeeded(req.user!, "articles.publish", keys, body);
    return this.admin.upsertArticle(req.user!.id, body, undefined, keys);
  }

  @Patch("articles/:id")
  @RequireAdminPermissions("articles.write")
  async updateArticle(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpsertArticleDto,
  ) {
    const keys = Object.keys((req.body ?? {}) as object);
    await this.assertPublishIfNeeded(req.user!, "articles.publish", keys, body);
    return this.admin.upsertArticle(req.user!.id, body, id, keys);
  }

  @Delete("articles/:id")
  @RequireAdminPermissions("articles.delete")
  removeArticle(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.admin.deleteArticle(req.user!.id, id);
  }

  @Get("paths")
  @RequireAdminPermissions("paths.read")
  learningPaths(@Query() query: AdminCatalogListQueryDto) {
    return this.admin.listLearningPaths(query);
  }

  @Post("paths")
  @RequireAdminPermissions("paths.manage")
  createLearningPath(
    @Req() req: AuthedRequest,
    @Body() body: UpsertLearningPathDto,
  ) {
    return this.admin.upsertLearningPath(req.user!.id, body);
  }

  @Get("paths/:pathId")
  @RequireAdminPermissions("paths.read")
  learningPath(@Param("pathId") pathId: string) {
    return this.admin.getLearningPath(pathId);
  }

  @Patch("paths/:pathId")
  @RequireAdminPermissions("paths.manage")
  updateLearningPath(
    @Req() req: AuthedRequest,
    @Param("pathId") pathId: string,
    @Body() body: UpsertLearningPathDto,
  ) {
    return this.admin.upsertLearningPath(req.user!.id, body, pathId);
  }

  @Delete("paths/:pathId")
  @RequireAdminPermissions("paths.manage")
  removeLearningPath(
    @Req() req: AuthedRequest,
    @Param("pathId") pathId: string,
  ) {
    return this.admin.deleteLearningPath(req.user!.id, pathId);
  }

  @Post("paths/:pathId/steps")
  @RequireAdminPermissions("paths.manage")
  createLearningPathStep(
    @Req() req: AuthedRequest,
    @Param("pathId") pathId: string,
    @Body() body: CreatePathStepDto,
  ) {
    return this.admin.createLearningPathStep(req.user!.id, pathId, body);
  }

  @Get("paths/:pathId/steps/:stepId")
  @RequireAdminPermissions("paths.read")
  learningPathStep(@Param("pathId") pathId: string, @Param("stepId") stepId: string) {
    return this.admin.getLearningPathStep(pathId, stepId);
  }

  @Patch("paths/:pathId/steps/:stepId")
  @RequireAdminPermissions("paths.manage")
  updateLearningPathStep(
    @Req() req: AuthedRequest,
    @Param("pathId") pathId: string,
    @Param("stepId") stepId: string,
    @Body() body: UpdatePathStepDto,
  ) {
    return this.admin.updateLearningPathStep(req.user!.id, pathId, stepId, body);
  }

  @Delete("paths/:pathId/steps/:stepId")
  @RequireAdminPermissions("paths.manage")
  removeLearningPathStep(
    @Req() req: AuthedRequest,
    @Param("pathId") pathId: string,
    @Param("stepId") stepId: string,
  ) {
    return this.admin.deleteLearningPathStep(req.user!.id, pathId, stepId);
  }

  // CMS
  @Get("cms/home")
  @RequireAdminPermissions("cms.read")
  homeCms() {
    return this.admin.getHomeCms();
  }

  @Patch("cms/home")
  @RequireAdminPermissions("cms.manage")
  updateHome(@Req() req: AuthedRequest, @Body() body: UpdateHomeCmsDto) {
    return this.admin.updateHomeCms(req.user!.id, body);
  }

  @Get("cms/paths")
  @RequireAdminPermissions("cms.read")
  pathsCms() {
    return this.admin.getPathsCms();
  }

  @Patch("cms/paths")
  @RequireAdminPermissions("cms.manage")
  updatePaths(@Req() req: AuthedRequest, @Body() body: UpdatePathsCmsDto) {
    return this.admin.updatePathsCms(req.user!.id, body);
  }

  @Get("cms/footer")
  @RequireAdminPermissions("cms.read")
  footerCms() {
    return this.admin.getFooterCms();
  }

  @Patch("cms/footer")
  @RequireAdminPermissions("cms.manage")
  updateFooter(@Req() req: AuthedRequest, @Body() body: UpdateFooterCmsDto) {
    return this.admin.updateFooterCms(req.user!.id, body);
  }

  @Get("cms/faq")
  @RequireAdminPermissions("cms.read")
  faq() {
    return this.admin.listFaq(true);
  }

  @Post("cms/faq")
  @RequireAdminPermissions("cms.manage")
  createFaq(@Req() req: AuthedRequest, @Body() body: UpsertFaqDto) {
    return this.admin.upsertFaq(req.user!.id, body);
  }

  @Patch("cms/faq/:id")
  @RequireAdminPermissions("cms.manage")
  updateFaq(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpsertFaqDto,
  ) {
    return this.admin.upsertFaq(req.user!.id, body, id);
  }

  @Delete("cms/faq/:id")
  @RequireAdminPermissions("cms.manage")
  deleteFaq(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.admin.deleteFaq(req.user!.id, id);
  }

  @Get("cms/course-notes")
  @RequireAdminPermissions("cms.read")
  coursePurchaseNotes(@Query() query: CoursePurchaseNotesQueryDto) {
    return this.admin.listCoursePurchaseNotes({
      scope: query.scope,
      courseId: query.courseId,
      includeUnpublished: true,
    });
  }

  @Post("cms/course-notes")
  @RequireAdminPermissions("cms.manage")
  createCoursePurchaseNote(
    @Req() req: AuthedRequest,
    @Body() body: UpsertCoursePurchaseNoteDto,
  ) {
    return this.admin.upsertCoursePurchaseNote(req.user!.id, body);
  }

  @Patch("cms/course-notes/:id")
  @RequireAdminPermissions("cms.manage")
  updateCoursePurchaseNote(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpsertCoursePurchaseNoteDto,
  ) {
    return this.admin.upsertCoursePurchaseNote(req.user!.id, body, id);
  }

  @Delete("cms/course-notes/:id")
  @RequireAdminPermissions("cms.manage")
  deleteCoursePurchaseNote(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
  ) {
    return this.admin.deleteCoursePurchaseNote(req.user!.id, id);
  }
}

function bookmarksAsRecord(badges: unknown): Record<string, unknown> {
  if (badges && typeof badges === "object") return badges as Record<string, unknown>;
  return {};
}
