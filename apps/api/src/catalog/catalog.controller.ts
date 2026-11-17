import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { UserRole } from "@zharfa/database";
import type { Request } from "express";
import {
  AuthGuard,
  extractSessionToken,
  type AuthedRequest,
} from "../identity/auth.guard";
import {
  RateLimitBucket,
  RateLimitStubGuard,
} from "../identity/rate-limit.stub";
import { SessionService } from "../identity/session.service";
import { CatalogService } from "./catalog.service";
import { PlaybackAuthzService } from "./playback-authz.service";
import { ProgressiveMediaAuthzService } from "./progressive-media-authz";
import { ListCoursesQueryDto } from "./dto/list-courses.dto";
import {
  ListTopicsQueryDto,
  TopicContentQueryDto,
} from "./dto/list-topics.dto";
import { JoinWaitlistDto } from "./dto/waitlist.dto";

@Controller("catalog")
export class CatalogController {
  constructor(
    private readonly catalog: CatalogService,
    private readonly playback: PlaybackAuthzService,
    private readonly progressiveMedia: ProgressiveMediaAuthzService,
    private readonly sessions: SessionService,
  ) {}

  /**
   * Authoritative progressive media gate for the web `/media` delivery route.
   * Covers may be public; lessons require a valid session + entitlement (or OWNER).
   */
  @Get("media/access")
  async mediaAccess(
    @Req() req: Request,
    @Query("path") mediaPath?: string,
  ) {
    const path = mediaPath?.trim() ?? "";
    const token = extractSessionToken(req);
    let actor: { userId: string; role: UserRole } | null = null;
    if (token) {
      const session = await this.sessions.findValidSession(token);
      if (session?.user) {
        actor = { userId: session.user.id, role: session.user.role };
      }
    }
    const result = await this.progressiveMedia.authorize(actor, path);
    return { ok: true as const, ...result };
  }

  @Get("categories")
  listCategories() {
    return this.catalog.listCategories();
  }

  @Get("topics")
  listTopics(@Query() query: ListTopicsQueryDto) {
    return this.catalog.listPublishedTopics(query);
  }

  @Get("topics/tree")
  topicTree() {
    return this.catalog.listTopicTree();
  }

  @Get("topics/:slug")
  getTopic(@Param("slug") slug: string, @Query() query: TopicContentQueryDto) {
    return this.catalog.getTopicBySlug(slug, query);
  }

  @Get("courses")
  listCourses(@Query() query: ListCoursesQueryDto) {
    return this.catalog.listCourses(query);
  }

  @Get("courses/featured")
  featuredCourses() {
    return this.catalog.featuredCourses();
  }

  @Post("courses/:slug/waitlist")
  @UseGuards(RateLimitStubGuard)
  @RateLimitBucket("waitlist")
  joinWaitlist(@Param("slug") slug: string, @Body() dto: JoinWaitlistDto) {
    return this.catalog.joinCourseWaitlist(slug, dto.phone);
  }

  @Get("courses/:slug/related-articles")
  relatedArticles(
    @Param("slug") slug: string,
    @Query("limit") limit?: string,
  ) {
    const parsed = limit ? Number(limit) : 4;
    return this.catalog.listRelatedArticlesForCourse(
      slug,
      Number.isFinite(parsed) ? parsed : 4,
    );
  }

  @Get("courses/:slug/tracks")
  courseTracks(@Param("slug") slug: string) {
    return this.catalog.listTracksForCourse(slug);
  }

  @Get("courses/:slug/lessons/:lessonId/playback")
  @UseGuards(AuthGuard)
  lessonPlayback(
    @Req() req: AuthedRequest,
    @Param("slug") slug: string,
    @Param("lessonId") lessonId: string,
  ) {
    return this.playback.lessonPlayback(req.user!.id, slug, lessonId);
  }

  @Get("courses/:slug/hero-playback")
  @UseGuards(AuthGuard)
  heroPlayback(@Req() req: AuthedRequest, @Param("slug") slug: string) {
    return this.playback.courseHeroPlayback(req.user!.id, slug);
  }

  @Get("courses/:slug/free-zip-manifest")
  @UseGuards(AuthGuard)
  freeZipManifest(@Req() req: AuthedRequest, @Param("slug") slug: string) {
    return this.playback.freeZipManifest(req.user!.id, slug);
  }

  @Get("courses/:slug")
  getCourse(@Param("slug") slug: string) {
    return this.catalog.getCourseBySlug(slug);
  }

  @Get("paths")
  listPaths() {
    return this.catalog.listPaths();
  }

  @Get("paths/:slug/steps/:stepSlug")
  getPathStep(@Param("slug") slug: string, @Param("stepSlug") stepSlug: string) {
    return this.catalog.getPathStep(slug, stepSlug);
  }

  @Get("paths/:slug")
  getPath(@Param("slug") slug: string) {
    return this.catalog.getPathBySlug(slug);
  }

  @Get("meta/offer-kinds")
  offerKinds() {
    return { items: this.catalog.offerKinds() };
  }

  @Get("meta/levels")
  levels() {
    return this.catalog.listLevels();
  }

  @Get("meta/paths-page")
  pathsPage() {
    return this.catalog.getPathsPageCms();
  }

  @Get("meta/home-announcement")
  homeAnnouncement() {
    return this.catalog.getHomeAnnouncement();
  }

  @Get("faq")
  faq() {
    return this.catalog.listPublishedFaq();
  }

  @Get("footer-trusts")
  footerTrusts() {
    return this.catalog.getFooterTrusts();
  }

  @Get("articles")
  articles() {
    return this.catalog.listArticles();
  }

  @Get("articles/:slug")
  article(@Param("slug") slug: string) {
    return this.catalog.getArticleBySlug(slug);
  }
}
