import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  VideoAssetStatus,
  VideoPlaybackProvider,
  VideoProcessingJobStatus,
  VideoRenditionKind,
} from "@zharfa/database";

const migrationSql = readFileSync(
  path.resolve(
    __dirname,
    "../../../../packages/database/prisma/migrations/20261116180000_dx_vod_phase2/migration.sql",
  ),
  "utf8",
);

describe("DX VOD Phase 2 schema compatibility", () => {
  it("exposes expected enums from generated client", () => {
    expect(Object.values(VideoPlaybackProvider)).toEqual(
      expect.arrayContaining([
        "SPOTPLAYER",
        "SITE_PROGRESSIVE",
        "DX_VOD",
      ]),
    );
    expect(Object.values(VideoAssetStatus)).toContain("PUBLISHED");
    expect(Object.values(VideoRenditionKind)).toContain("HLS_VARIANT");
    expect(Object.values(VideoProcessingJobStatus)).toContain("QUEUED");
  });

  it("migration is additive: creates new types/tables, does not DROP Lesson columns", () => {
    expect(migrationSql).toMatch(/CREATE TYPE "VideoPlaybackProvider"/);
    expect(migrationSql).toMatch(/CREATE TABLE "VideoAsset"/);
    expect(migrationSql).toMatch(/CREATE TABLE "PlaybackSession"/);
    expect(migrationSql).toMatch(/CREATE TABLE "VideoSecuritySetting"/);
    expect(migrationSql).not.toMatch(/\bDROP TABLE "Lesson"/i);
    expect(migrationSql).not.toMatch(/\bDROP COLUMN "videoAsset"/i);
    expect(migrationSql).not.toMatch(/\bDROP TYPE "CourseOfferKind"/i);
  });

  it("migration backfills playbackProvider and keeps progressive path", () => {
    expect(migrationSql).toMatch(/ADD COLUMN IF NOT EXISTS "playbackProvider"/);
    expect(migrationSql).toMatch(/SITE_PROGRESSIVE/);
    expect(migrationSql).toMatch(
      /WHEN "videoAsset" IS NOT NULL AND btrim\("videoAsset"\) <> ''/,
    );
  });

  it("declares FKs and indexes for VideoAsset graph", () => {
    expect(migrationSql).toMatch(/VideoAsset_courseId_fkey/);
    expect(migrationSql).toMatch(/Lesson_activeVideoAssetId_fkey/);
    expect(migrationSql).toMatch(/VideoAsset_courseId_status_idx/);
    expect(migrationSql).toMatch(/PlaybackSession_userId_status_expiresAt_idx/);
  });
});
