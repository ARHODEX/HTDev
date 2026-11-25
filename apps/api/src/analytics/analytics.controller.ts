import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { OwnerGuard } from "../commerce/roles.guard";
import { RequireAdminPermissions } from "../admin-rbac/admin-permissions.decorator";
import { extractSessionToken } from "../identity/auth.guard";
import { SessionService } from "../identity/session.service";
import { ProductAnalyticsService } from "./analytics.service";
import { IngestAnalyticsDto } from "./dto/ingest-events.dto";

@Controller()
export class AnalyticsController {
  constructor(
    private readonly analytics: ProductAnalyticsService,
    private readonly sessions: SessionService,
  ) {}

  @Post("analytics/events")
  @HttpCode(202)
  async ingest(@Req() req: Request, @Body() body: IngestAnalyticsDto) {
    const token = extractSessionToken(req);
    let userId: string | null = null;
    if (token) {
      const session = await this.sessions.findValidSession(token);
      userId = session?.userId ?? null;
    }
    const forwarded = req.headers["x-forwarded-for"];
    const ipAddress =
      (typeof forwarded === "string"
        ? forwarded.split(",")[0]?.trim()
        : Array.isArray(forwarded)
          ? forwarded[0]?.trim()
          : null) ||
      req.socket.remoteAddress ||
      null;
    return this.analytics.ingest(body, {
      userId,
      userAgent: req.headers["user-agent"] ?? null,
      ipAddress,
    });
  }

  @Get("admin/analytics/realtime")
  @UseGuards(OwnerGuard)
  @RequireAdminPermissions("analytics.read")
  realtime(@Query("limit") limit?: string) {
    return this.analytics.realtime(Number(limit) || 40);
  }

  @Get("admin/analytics/traffic")
  @RequireAdminPermissions("analytics.read")
  @UseGuards(OwnerGuard)
  async traffic(
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("channel") channel?: string,
  ) {
    const range = parseInclusiveUtcRange(from, to);
    return this.analytics.overview(range.from, range.to, { channel });
  }

  @Get("admin/analytics/path")
  @RequireAdminPermissions("analytics.read")
  @UseGuards(OwnerGuard)
  async pathInsights(
    @Query("path") path?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const range = parseInclusiveUtcRange(from, to);
    return this.analytics.pathInsights(path ?? "", range.from, range.to);
  }
}

function parseInclusiveUtcRange(from?: string, to?: string) {
  const fallbackTo = new Date();
  const fallbackFrom = new Date(fallbackTo.getTime() - 30 * 86400000);

  const fromDate = from ? new Date(`${from}T00:00:00.000Z`) : fallbackFrom;
  const toDate = to ? new Date(`${to}T23:59:59.999Z`) : fallbackTo;

  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    return { from: fallbackFrom, to: fallbackTo };
  }
  return { from: fromDate, to: toDate };
}
