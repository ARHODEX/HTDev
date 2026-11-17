import { describe, expect, it } from "vitest";
import {
  classifyHlsFailure,
  DX_HLS_ABR_CONFIG,
  extractHlsHttpStatus,
  labelForLevel,
  mapHlsLevels,
} from "./hls-quality";

describe("hls-quality (unit)", () => {
  it("labels only from real height / bitrate — no invented ladder", () => {
    expect(labelForLevel({ height: 360 })).toBe("360p");
    expect(labelForLevel({ height: 720 })).toBe("720p");
    expect(labelForLevel({ height: 1080 })).toBe("1080p");
    expect(labelForLevel({ height: 540 })).toBe("540p");
    expect(labelForLevel({ bitrate: 800_000 })).toMatch(/kbps/);
  });

  it("maps only provided levels (does not fabricate 1080p)", () => {
    const levels = mapHlsLevels([
      { height: 360, width: 640, bitrate: 800_000 },
      { height: 720, width: 1280, bitrate: 2_500_000 },
    ]);
    expect(levels).toHaveLength(2);
    expect(levels.map((l) => l.label)).toEqual(["360p", "720p"]);
    expect(levels.some((l) => l.label === "1080p")).toBe(false);
  });

  it("L-84-2: disambiguates duplicate resolution labels via bitrate", () => {
    const levels = mapHlsLevels([
      { height: 720, width: 1280, bitrate: 1_500_000 },
      { height: 720, width: 1280, bitrate: 3_000_000 },
    ]);
    const a = levels[0]!;
    const b = levels[1]!;
    expect(a.label).not.toBe(b.label);
    expect(a.label).toMatch(/720p/);
    expect(b.label).toMatch(/720p/);
    expect(a.index).toBe(0);
    expect(b.index).toBe(1);
  });

  it("classifies auth / key / manifest failures", () => {
    expect(
      classifyHlsFailure({
        type: "networkError",
        details: "fragLoadError",
        responseCode: 403,
      }),
    ).toBe("auth");
    expect(
      classifyHlsFailure({
        type: "networkError",
        details: "keyLoadError",
      }),
    ).toBe("key");
    expect(
      classifyHlsFailure({
        type: "networkError",
        details: "manifestLoadError",
      }),
    ).toBe("manifest");
    expect(
      classifyHlsFailure({
        type: "mediaError",
        details: "bufferAppendError",
      }),
    ).toBe("media");
  });

  it("L-84-4: auth from networkDetails.status; missing metadata is not auth", () => {
    expect(
      extractHlsHttpStatus({
        networkDetails: { status: 401 },
      }),
    ).toBe(401);
    expect(
      classifyHlsFailure({
        type: "networkError",
        details: "fragLoadError",
        networkDetails: { status: 403 },
      }),
    ).toBe("auth");
    expect(
      classifyHlsFailure({
        type: "networkError",
        details: "fragLoadError",
      }),
    ).toBe("segment");
    expect(
      classifyHlsFailure({
        type: "networkError",
        details: "genericFailure",
      }),
    ).toBe("network");
  });

  it("documents conservative ABR defaults", () => {
    expect(DX_HLS_ABR_CONFIG.startLevel).toBe(-1);
    expect(DX_HLS_ABR_CONFIG.capLevelToPlayerSize).toBe(true);
    expect(DX_HLS_ABR_CONFIG.abrBandWidthUpFactor).toBeLessThan(1);
    expect(DX_HLS_ABR_CONFIG.maxMaxBufferLength).toBeLessThanOrEqual(60);
  });
});
