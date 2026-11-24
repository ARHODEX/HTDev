import {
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
import { SpotPlayerLicenseStatus } from "@zharfa/database";
import { AuthGuard, type AuthedRequest } from "../identity/auth.guard";
import { OwnerGuard } from "../commerce/roles.guard";
import { RequireAdminPermissions } from "../admin-rbac/admin-permissions.decorator";
import {
  GrantFreeAccessDto,
  UpdateSpotPlayerSettingsDto,
  UpsertCourseMappingDto,
} from "./dto/spotplayer.dto";
import { SpotPlayerService } from "./spotplayer.service";

@Controller("spotplayer")
export class SpotPlayerController {
  constructor(private readonly spotplayer: SpotPlayerService) {}

  /** Student: list my access / licenses + platform instructions. */
  @Get("access")
  @UseGuards(AuthGuard)
  async myAccess(@Req() req: AuthedRequest) {
    return this.spotplayer.listMyAccess(req.user!.id);
  }

  /** Free course grant — no payment gateway. */
  @Post("access/free")
  @UseGuards(AuthGuard)
  async grantFree(
    @Req() req: AuthedRequest,
    @Body() body: GrantFreeAccessDto,
  ) {
    return this.spotplayer.grantFreeAccess(req.user!.id, body.courseSlug);
  }

  /** Enrollment check for FREE on-site entitlement (ZIP / future DX_VOD). */
  @Get("access/free-entitlement")
  @UseGuards(AuthGuard)
  async freeEntitlement(
    @Req() req: AuthedRequest,
    @Query("courseSlug") courseSlug: string,
  ) {
    const enrolled = await this.spotplayer.hasFreeEnrollment(
      req.user!.id,
      courseSlug ?? "",
    );
    return { enrolled, courseSlug: courseSlug ?? "" };
  }

  /** Public-ish platform facts (authenticated) for UI copy. */
  @Get("platforms")
  async platforms() {
    const config = await this.spotplayer.getPublicConfig();
    return {
      platformSupport: config.platformSupport,
      integrationStatus: config.integrationStatus,
    };
  }

  // ── Admin ────────────────────────────────────────────────────────────

  @Get("admin/config")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("spotplayer.read")
  async adminConfig() {
    return this.spotplayer.getPublicConfig();
  }

  @Patch("admin/config")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("spotplayer.manage")
  async updateConfig(@Body() body: UpdateSpotPlayerSettingsDto) {
    return this.spotplayer.updateSettings(body);
  }

  @Get("admin/mappings")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("spotplayer.read")
  async listMappings() {
    return this.spotplayer.listMappings();
  }

  @Post("admin/mappings")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("spotplayer.manage")
  async upsertMapping(@Body() body: UpsertCourseMappingDto) {
    return this.spotplayer.upsertMapping(body);
  }

  @Get("admin/licenses")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("spotplayer.read")
  async adminLicenses(
    @Query("status") status?: string,
    @Query("q") q?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("reconcileStatus") reconcileStatus?: string,
  ) {
    const parsed =
      status &&
      Object.values(SpotPlayerLicenseStatus).includes(
        status as SpotPlayerLicenseStatus,
      )
        ? (status as SpotPlayerLicenseStatus)
        : undefined;
    return this.spotplayer.adminListLicenses({
      status: parsed,
      q,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
      reconcileStatus,
    });
  }

  @Post("admin/licenses/:id/retry")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("spotplayer.retry")
  async retry(@Param("id") id: string) {
    return this.spotplayer.retryLicense(id);
  }

  @Get("admin/diagnostics")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("spotplayer.read")
  async diagnostics() {
    return this.spotplayer.adminDiagnostics();
  }
}
