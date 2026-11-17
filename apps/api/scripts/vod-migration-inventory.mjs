/**
 * Development inventory of legacy vs DX_VOD lessons — read-only.
 * Never mutates playback sources.
 */
import { createRequire } from "node:module";
import { existsSync, statSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { PrismaClient } = require("@zharfa/database");
const prisma = new PrismaClient();

function mediaRoot() {
  if (process.env.MEDIA_UPLOAD_DIR?.trim()) {
    return process.env.MEDIA_UPLOAD_DIR.trim();
  }
  // Prefer monorepo web public media when run from apps/api
  const candidates = [
    path.join(process.cwd(), "..", "web", "public", "media"),
    path.join(process.cwd(), "public", "media"),
    path.join(process.cwd(), "apps", "web", "public", "media"),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return candidates[0];
}

async function main() {
  const root = mediaRoot();
  const lessons = await prisma.lesson.findMany({
    select: {
      id: true,
      title: true,
      playbackProvider: true,
      videoAsset: true,
      activeVideoAssetId: true,
      course: { select: { slug: true, title: true } },
      activeVideoAsset: { select: { status: true } },
    },
    orderBy: [{ courseId: "asc" }, { sortOrder: "asc" }],
  });

  const counts = {
    total: lessons.length,
    SITE_PROGRESSIVE: 0,
    SPOTPLAYER: 0,
    DX_VOD: 0,
    progressiveFileMissing: 0,
    progressiveFilePresent: 0,
    dxApprovedBound: 0,
  };

  for (const l of lessons) {
    counts[l.playbackProvider] = (counts[l.playbackProvider] ?? 0) + 1;
    if (l.playbackProvider === "SITE_PROGRESSIVE" && l.videoAsset?.startsWith("/media/")) {
      const rel = l.videoAsset.slice("/media/".length);
      const fsPath = path.join(root, rel);
      if (existsSync(fsPath)) {
        counts.progressiveFilePresent += 1;
      } else {
        counts.progressiveFileMissing += 1;
      }
    }
    if (
      l.playbackProvider === "DX_VOD" &&
      (l.activeVideoAsset?.status === "APPROVED" ||
        l.activeVideoAsset?.status === "PUBLISHED")
    ) {
      counts.dxApprovedBound += 1;
    }
  }

  console.log(
    JSON.stringify(
      {
        mediaRoot: root,
        counts,
        sampleMissing: lessons
          .filter(
            (l) =>
              l.playbackProvider === "SITE_PROGRESSIVE" &&
              l.videoAsset?.startsWith("/media/") &&
              !existsSync(path.join(root, l.videoAsset.slice("/media/".length))),
          )
          .slice(0, 5)
          .map((l) => ({
            slug: l.course.slug,
            title: l.title,
            videoAsset: l.videoAsset,
          })),
        policy:
          "No automatic cutover. Use OWNER /admin/vod-migration/* after DX asset APPROVED.",
      },
      null,
      2,
    ),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
