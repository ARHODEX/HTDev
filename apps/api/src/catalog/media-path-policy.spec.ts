import { describe, expect, it } from "vitest";
import { isAllowedLocalMediaAssetUrl } from "./media-path-policy";

describe("isAllowedLocalMediaAssetUrl", () => {
  it("allows lesson media uuids", () => {
    expect(
      isAllowedLocalMediaAssetUrl(
        "/media/lessons/6c3dc3b3-e37b-4e5e-b9ff-babc58dd5abb.mp4",
      ),
    ).toBe(true);
  });

  it("rejects traversal, remote, and non-media paths", () => {
    expect(
      isAllowedLocalMediaAssetUrl("/media/lessons/../covers/x.mp4"),
    ).toBe(false);
    expect(isAllowedLocalMediaAssetUrl("/artwork/a.mp4")).toBe(false);
    expect(isAllowedLocalMediaAssetUrl("https://evil/a.mp4")).toBe(false);
    expect(
      isAllowedLocalMediaAssetUrl("/media/lessons/not-uuid.mp4"),
    ).toBe(false);
  });
});
