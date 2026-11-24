import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  AiStudioApprovalStatus,
  AiStudioJobStatus,
  AiStudioJobType,
  Prisma,
} from "@zharfa/database";
import { isAiStudioV1Enabled } from "../ai/ai-router.service";
import { PrismaService } from "../prisma/prisma.service";
import { contentVersionHash as versionHash } from "./stable-hash";

@Injectable()
export class ReviewStudioService {
  constructor(private readonly prisma: PrismaService) {}

  private assertEnabled() {
    if (!isAiStudioV1Enabled()) throw new NotFoundException();
  }

  async listPending() {
    this.assertEnabled();
    const jobs = await this.prisma.aiStudioJob.findMany({
      where: { status: AiStudioJobStatus.WAITING_APPROVAL },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: {
        approvals: {
          where: { status: AiStudioApprovalStatus.PENDING },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });
    return {
      items: jobs.map((j) => ({
        id: j.id,
        type: j.type,
        status: j.status,
        model: j.model,
        createdAt: j.createdAt.toISOString(),
        updatedAt: j.updatedAt.toISOString(),
        pendingApprovalId: j.approvals[0]?.id ?? null,
        contentVersionHash: j.approvals[0]?.contentVersionHash ?? null,
        summary: summarizeResult(j.type, j.resultJson),
      })),
    };
  }

  async getReviewItem(jobId: string) {
    this.assertEnabled();
    const job = await this.prisma.aiStudioJob.findUnique({
      where: { id: jobId },
      include: {
        approvals: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    });
    if (!job) throw new NotFoundException("جاب یافت نشد.");

    let article = null;
    const result = (job.resultJson ?? {}) as { articleId?: string };
    if (result.articleId) {
      article = await this.prisma.article.findUnique({
        where: { id: result.articleId },
      });
    }

    let course = null;
    const courseId = (job.resultJson as { courseId?: string } | null)?.courseId;
    if (courseId) {
      course = await this.prisma.course.findUnique({
        where: { id: courseId },
        include: {
          modules: {
            orderBy: { sortOrder: "asc" },
            include: {
              lessons: { orderBy: { sortOrder: "asc" } },
            },
          },
        },
      });
    }

    return {
      job: {
        id: job.id,
        type: job.type,
        status: job.status,
        result: job.resultJson,
        createdAt: job.createdAt.toISOString(),
      },
      approvals: job.approvals,
      article,
      course,
    };
  }

  /**
   * Final publish for generated article drafts.
   * Requires version hash match — editing article after generation invalidates approval.
   */
  async publishArticle(
    actorUserId: string | null,
    jobId: string,
    contentVersionHash: string,
  ) {
    this.assertEnabled();
    const job = await this.prisma.aiStudioJob.findUnique({
      where: { id: jobId },
    });
    if (!job || job.type !== AiStudioJobType.ARTICLE_GENERATE) {
      throw new NotFoundException("جاب تولید مقاله یافت نشد.");
    }
    if (job.status !== AiStudioJobStatus.WAITING_APPROVAL) {
      throw new ForbiddenException("این جاب برای انتشار آماده نیست.");
    }

    const result = (job.resultJson ?? {}) as {
      articleId?: string;
      articleVersionHash?: string;
      qa?: { ok?: boolean };
    };
    if (!result.articleId || !result.articleVersionHash) {
      throw new BadRequestException("پیش‌نویس مقاله به جاب وصل نیست.");
    }
    if (contentVersionHash !== result.articleVersionHash) {
      throw new ForbiddenException(
        "نسخه محتوا تغییر کرده؛ تأیید انتشار نامعتبر است.",
      );
    }

    const article = await this.prisma.article.findUnique({
      where: { id: result.articleId },
    });
    if (!article) throw new NotFoundException("مقاله یافت نشد.");

    const currentHash = versionHash({
      id: article.id,
      slug: article.slug,
      title: article.title,
      body: article.body,
      seoTitle: article.seoTitle,
      seoDescription: article.seoDescription,
    });
    if (currentHash !== result.articleVersionHash) {
      throw new ForbiddenException(
        "مقاله پس از تولید ویرایش شده؛ ابتدا تولید/تأیید مجدد لازم است.",
      );
    }

    // QA score informs the human reviewer but does not auto-block OWNER publish.
    // Critical structural absence (no article) is already gated above.

    const pending = await this.prisma.aiStudioApproval.findFirst({
      where: {
        jobId,
        status: AiStudioApprovalStatus.PENDING,
        contentVersionHash: result.articleVersionHash,
      },
      orderBy: { createdAt: "desc" },
    });
    if (!pending) throw new NotFoundException("تأیید در انتظار یافت نشد.");

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.aiStudioApproval.update({
        where: { id: pending.id },
        data: {
          status: AiStudioApprovalStatus.APPROVED,
          decidedByUserId: actorUserId,
          decidedAt: new Date(),
          note: "publish_approved",
        },
      });
      const art = await tx.article.update({
        where: { id: article.id },
        data: {
          published: true,
          publishedAt: article.publishedAt ?? new Date(),
          noIndex: false,
        },
      });
      await tx.aiStudioJob.update({
        where: { id: jobId },
        data: {
          status: AiStudioJobStatus.SUCCEEDED,
          completedAt: new Date(),
          resultJson: {
            ...result,
            stage: "published",
            publishedAt: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      });
      await tx.aiStudioAuditEvent.create({
        data: {
          jobId,
          actorUserId: actorUserId ?? undefined,
          action: "article.publish",
          summary: "انتشار مقاله از Review Studio",
          metadata: { articleId: art.id } as Prisma.InputJsonValue,
        },
      });
      return art;
    });

    return {
      ok: true,
      article: {
        id: updated.id,
        slug: updated.slug,
        published: updated.published,
      },
    };
  }

  async rejectGeneration(
    actorUserId: string | null,
    jobId: string,
    note?: string,
  ) {
    this.assertEnabled();
    const job = await this.prisma.aiStudioJob.findUnique({
      where: { id: jobId },
    });
    if (!job) throw new NotFoundException("جاب یافت نشد.");
    if (job.status !== AiStudioJobStatus.WAITING_APPROVAL) {
      throw new ForbiddenException("این جاب قابل رد نیست.");
    }

    await this.prisma.aiStudioApproval.updateMany({
      where: { jobId, status: AiStudioApprovalStatus.PENDING },
      data: {
        status: AiStudioApprovalStatus.REJECTED,
        decidedByUserId: actorUserId,
        decidedAt: new Date(),
        note: note?.trim() || "rejected_in_review",
      },
    });

    await this.prisma.aiStudioJob.update({
      where: { id: jobId },
      data: {
        status: AiStudioJobStatus.CANCELLED,
        cancelledAt: new Date(),
        completedAt: new Date(),
      },
    });

    await this.prisma.aiStudioAuditEvent.create({
      data: {
        jobId,
        actorUserId: actorUserId ?? undefined,
        action: "review.reject",
        summary: "رد در Review Studio",
        metadata: { note: note ?? null } as Prisma.InputJsonValue,
      },
    });

    return { ok: true, jobId, status: "CANCELLED" };
  }
}

function summarizeResult(
  type: AiStudioJobType,
  resultJson: Prisma.JsonValue | null,
): string {
  const r = (resultJson ?? {}) as Record<string, unknown>;
  if (type === AiStudioJobType.ARTICLE_BRIEF) {
    const brief = r.brief as { title?: string } | undefined;
    return brief?.title ? `بریف: ${brief.title}` : "بریف مقاله";
  }
  if (type === AiStudioJobType.ARTICLE_GENERATE) {
    return r.articleSlug
      ? `پیش‌نویس: ${String(r.articleSlug)}`
      : "پیش‌نویس مقاله";
  }
  if (type === AiStudioJobType.COURSE_BRIEF || type === AiStudioJobType.COURSE_ARCHITECTURE) {
    return r.courseTitle ? `دوره: ${String(r.courseTitle)}` : "بریف/ساختار دوره";
  }
  return type;
}
