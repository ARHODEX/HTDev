import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { OwnerGuard } from "../../commerce/roles.guard";
import { AdminOwnerOnly, RequireAdminPermissions } from "../../admin-rbac/admin-permissions.decorator";
import { AuditService } from "../../admin/audit.service";
import { VodOpsService } from "./vod-ops.service";

@Controller("admin/vod-ops")
@UseGuards(OwnerGuard)
export class VodOpsController {
  constructor(
    private readonly ops: VodOpsService,
    private readonly audit: AuditService,
  ) {}

  @Get("overview")
  @RequireAdminPermissions("vod.read")
  overview(): Promise<Record<string, unknown>> {
    return this.ops.overview();
  }

  @Get("events")
  @RequireAdminPermissions("vod.read")
  events(
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("category") category?: string,
    @Query("severity") severity?: string,
    @Query("outcome") outcome?: string,
    @Query("courseId") courseId?: string,
    @Query("lessonId") lessonId?: string,
    @Query("cursor") cursor?: string,
    @Query("limit") limit?: string,
  ): Promise<Record<string, unknown>> {
    return this.ops.events({
      from,
      to,
      category,
      severity,
      outcome,
      courseId,
      lessonId,
      cursor,
      limit,
    });
  }

  @Get("alerts")
  @RequireAdminPermissions("vod.read")
  alerts(): Promise<Record<string, unknown>> {
    return this.ops.alertHistory();
  }

  @Get("courses/:idOrSlug")
  @RequireAdminPermissions("vod.read")
  course(@Param("idOrSlug") idOrSlug: string): Promise<Record<string, unknown>> {
    return this.ops.courseDiagnostics(idOrSlug);
  }

  @Get("assets")
  @RequireAdminPermissions("vod.read")
  assets(
    @Query("q") q?: string,
    @Query("status") status?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    return this.ops.listAssets({
      q,
      status,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
  }

  @Get("jobs")
  @RequireAdminPermissions("vod.read")
  jobs(
    @Query("status") status?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    return this.ops.listJobs({
      status,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
  }

  @Post("retention/purge")
  @AdminOwnerOnly()
  @RequireAdminPermissions("vod.retention.purge")
  async purge() {
    const result = await this.ops.purgeRetention();
    await this.audit.record({
      action: "vod_ops.retention_purge",
      entityType: "VodOpsEvent",
      entityId: null,
      summary: `پاکسازی رویدادهای عملیاتی VOD: ${result.deleted} ردیف`,
      metadata: result,
    });
    return result;
  }
}
