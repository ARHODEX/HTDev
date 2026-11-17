import { describe, expect, it } from "vitest";

/**
 * Pure selection rules mirroring AuthorizedLessonWatch + DxVodPlayer progressive gate.
 * Keeps frontend from inventing media URLs or splitting players by delivery mode.
 */

type NestPlayback =
  | {
      playbackKind: "DX_VOD";
      courseId: string;
      lessonId: string;
      videoAssetId: string;
    }
  | {
      playbackKind: "SITE_PROGRESSIVE";
      courseId: string;
      lessonId: string;
      src: string;
    };

export function toCanonicalPlayerProps(data: NestPlayback): {
  mode: "dx_vod" | "progressive";
  courseId: string;
  lessonId: string;
  videoAssetId?: string;
  src?: string;
} | null {
  if (data.playbackKind === "DX_VOD") {
    if (!data.courseId || !data.lessonId || !data.videoAssetId) return null;
    return {
      mode: "dx_vod",
      courseId: data.courseId,
      lessonId: data.lessonId,
      videoAssetId: data.videoAssetId,
    };
  }
  if (data.playbackKind === "SITE_PROGRESSIVE") {
    const src = data.src?.trim() ?? "";
    if (!data.courseId || !data.lessonId || !src) return null;
    if (
      !src.startsWith("/media/covers/") &&
      !src.startsWith("/media/lessons/")
    ) {
      return null;
    }
    return {
      mode: "progressive",
      courseId: data.courseId,
      lessonId: data.lessonId,
      src,
    };
  }
  return null;
}

describe("canonical player selection", () => {
  it("DX_VOD → dx_vod mode with opaque videoAssetId", () => {
    const props = toCanonicalPlayerProps({
      playbackKind: "DX_VOD",
      courseId: "c1",
      lessonId: "l1",
      videoAssetId: "va1",
    });
    expect(props).toEqual({
      mode: "dx_vod",
      courseId: "c1",
      lessonId: "l1",
      videoAssetId: "va1",
    });
  });

  it("SITE_PROGRESSIVE → progressive mode with authorized /media src", () => {
    const props = toCanonicalPlayerProps({
      playbackKind: "SITE_PROGRESSIVE",
      courseId: "c1",
      lessonId: "l1",
      src: "/media/lessons/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.mp4",
    });
    expect(props?.mode).toBe("progressive");
    expect(props?.src).toMatch(/^\/media\/lessons\//);
  });

  it("rejects client-invented absolute URLs", () => {
    expect(
      toCanonicalPlayerProps({
        playbackKind: "SITE_PROGRESSIVE",
        courseId: "c1",
        lessonId: "l1",
        src: "https://evil.example/video.mp4",
      }),
    ).toBeNull();
  });

  it("rejects /previews stubs", () => {
    expect(
      toCanonicalPlayerProps({
        playbackKind: "SITE_PROGRESSIVE",
        courseId: "c1",
        lessonId: "l1",
        src: "/previews/lesson-preview.mp4",
      }),
    ).toBeNull();
  });

  it("both modes share one player component contract (mode discriminator)", () => {
    const a = toCanonicalPlayerProps({
      playbackKind: "DX_VOD",
      courseId: "c1",
      lessonId: "l1",
      videoAssetId: "va1",
    });
    const b = toCanonicalPlayerProps({
      playbackKind: "SITE_PROGRESSIVE",
      courseId: "c1",
      lessonId: "l1",
      src: "/media/covers/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.mp4",
    });
    expect(a?.mode).toBe("dx_vod");
    expect(b?.mode).toBe("progressive");
    expect(new Set([a?.mode, b?.mode]).size).toBe(2);
  });
});
