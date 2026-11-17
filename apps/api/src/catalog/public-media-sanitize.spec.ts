import { describe, expect, it } from "vitest";
import {
  assertNoPublicMediaPathLeak,
  publicLessonMediaFlags,
} from "./public-media-sanitize";
import {
  toPublicCourseCard,
  toPublicCourseDetail,
} from "./catalog.mapper";
import {
  CourseOfferKind,
  CoursePublicationStatus,
  LessonReviewStatus,
  VideoPlaybackProvider,
} from "@zharfa/database";

describe("publicLessonMediaFlags", () => {
  it("flags site video without exposing paths", () => {
    const flags = publicLessonMediaFlags({
      isPreview: false,
      videoAsset: "/media/lessons/6c3dc3b3-e37b-4e5e-b9ff-babc58dd5abb.mp4",
      previewAsset: null,
      spotPlayerProtected: false,
    });
    expect(flags).toEqual({
      hasSiteVideo: true,
      hasPreviewMedia: false,
      hasDxVodPlayback: false,
    });
  });

  it("hides full lessons when SpotPlayer-protected", () => {
    const flags = publicLessonMediaFlags({
      isPreview: false,
      videoAsset: "/media/lessons/6c3dc3b3-e37b-4e5e-b9ff-babc58dd5abb.mp4",
      previewAsset: null,
      spotPlayerProtected: true,
      dxVodBound: true,
    });
    expect(flags.hasSiteVideo).toBe(false);
    expect(flags.hasDxVodPlayback).toBe(false);
  });

  it("flags DX_VOD capability without asset id", () => {
    const flags = publicLessonMediaFlags({
      isPreview: false,
      videoAsset: null,
      previewAsset: null,
      spotPlayerProtected: false,
      dxVodBound: true,
    });
    expect(flags.hasDxVodPlayback).toBe(true);
    expect(flags.hasSiteVideo).toBe(false);
  });

  it("does not advertise non-policy paths like /previews seed stubs", () => {
    const flags = publicLessonMediaFlags({
      isPreview: false,
      videoAsset: "/previews/lesson-preview.mp4",
      previewAsset: null,
      spotPlayerProtected: false,
    });
    expect(flags.hasSiteVideo).toBe(false);
    expect(flags.hasDxVodPlayback).toBe(false);
  });
});

describe("toPublicCourseDetail media leak regression", () => {
  const baseCourse = {
    id: "c1",
    slug: "free-course",
    title: "Free",
    summary: null,
    description: null,
    instructorName: null,
    showInstructor: false,
    categoryId: null,
    publicationStatus: CoursePublicationStatus.PUBLISHED,
    offerKind: CourseOfferKind.FREE,
    priceToman: 0 as unknown as never,
    compareAtToman: null,
    levelLabel: null,
    durationHours: null,
    lessonCount: 1,
    featured: false,
    sortOrder: 0,
    coverAsset: "/media/covers/6c3dc3b3-e37b-4e5e-b9ff-babc58dd5abb.webp",
    previewAsset: "/media/lessons/6c3dc3b3-e37b-4e5e-b9ff-babc58dd5abb.mp4",
    indexLabel: null,
    diagramCode: null,
    diagramKind: "BOUNDARY" as const,
    chainNodes: [] as string[],
    seoTitle: null,
    seoDescription: null,
    ogImage: null,
    noIndex: false,
    publishedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    category: null,
    spotPlayerMapping: null,
    topicLinks: [],
    modules: [
      {
        id: "m1",
        courseId: "c1",
        title: "M",
        summary: null,
        sortOrder: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        lessons: [
          {
            id: "l1",
            courseId: "c1",
            moduleId: "m1",
            title: "L",
            summary: null,
            sortOrder: 0,
            durationMinutes: 10,
            isPreview: false,
            previewAsset: null,
            videoAsset:
              "/media/lessons/6c3dc3b3-e37b-4e5e-b9ff-babc58dd5abb.mp4",
            playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
            activeVideoAssetId: null,
            reviewStatus: LessonReviewStatus.PUBLISHED,
            submittedByProfileId: null,
            reviewedByUserId: null,
            reviewNote: null,
            submittedAt: null,
            reviewedAt: null,
            publishedAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      },
    ],
  };

  it("FREE course detail never includes videoAsset/previewAsset paths", () => {
    const dto = toPublicCourseDetail(baseCourse as never, []);
    const leaks = assertNoPublicMediaPathLeak(dto);
    expect(leaks).toEqual([]);
    expect(dto).not.toHaveProperty("previewAsset");
    expect(dto.hasHeroPreview).toBe(true);
    const lesson = dto.modules[0]!.lessons[0]!;
    expect(lesson).not.toHaveProperty("videoAsset");
    expect(lesson).not.toHaveProperty("previewAsset");
    expect(lesson).not.toHaveProperty("activeVideoAssetId");
    expect(lesson).not.toHaveProperty("masterObjectKey");
    expect(lesson.hasSiteVideo).toBe(true);
  });

  it("PAID public detail also strips lesson media paths", () => {
    const dto = toPublicCourseDetail(
      {
        ...baseCourse,
        offerKind: CourseOfferKind.PAID,
        priceToman: 1_000_000 as unknown as never,
        spotPlayerMapping: { enabled: true },
      } as never,
      [],
    );
    expect(assertNoPublicMediaPathLeak(dto)).toEqual([]);
    expect(dto.modules[0]!.lessons[0]!.hasSiteVideo).toBe(false);
  });

  it("course cards never expose lesson or hero video paths", () => {
    const card = toPublicCourseCard(baseCourse as never);
    expect(assertNoPublicMediaPathLeak(card)).toEqual([]);
    expect(card).not.toHaveProperty("previewAsset");
    expect(card).not.toHaveProperty("videoAsset");
  });

  it("cover images may remain for cards (non-video)", () => {
    const dto = toPublicCourseDetail(baseCourse as never, []);
    expect(dto.coverAsset).toContain("/media/covers/");
  });
});
