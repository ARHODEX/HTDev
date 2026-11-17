import { describe, expect, it } from "vitest";
import {
  inferPlaybackProviderFromLegacyVideoAsset,
  isUnmigratedProgressive,
  playbackProviderLabel,
} from "./playback-provider";

describe("playback provider OWNER labels", () => {
  it("marks SITE_PROGRESSIVE as unmigrated", () => {
    expect(isUnmigratedProgressive("SITE_PROGRESSIVE")).toBe(true);
    expect(playbackProviderLabel("SITE_PROGRESSIVE")).toContain("مهاجرت‌نشده");
    expect(isUnmigratedProgressive("DX_VOD")).toBe(false);
    expect(isUnmigratedProgressive("SPOTPLAYER")).toBe(false);
  });

  it("matches Phase 2 SQL backfill rule", () => {
    expect(
      inferPlaybackProviderFromLegacyVideoAsset(
        "/media/lessons/6c3dc3b3-e37b-4e5e-b9ff-babc58dd5abb.mp4",
      ),
    ).toBe("SITE_PROGRESSIVE");
    expect(inferPlaybackProviderFromLegacyVideoAsset(null)).toBe("SPOTPLAYER");
    expect(inferPlaybackProviderFromLegacyVideoAsset("  ")).toBe("SPOTPLAYER");
  });
});
