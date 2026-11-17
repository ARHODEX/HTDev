import { describe, expect, it } from "vitest";
import {
  PLAYBACK_COMPLETION_THRESHOLD,
  PLAYBACK_POSITION_DURATION_TOLERANCE_SECONDS,
} from "./playback-progress.constants";

describe("playback progress rules (unit)", () => {
  it("uses 90% completion threshold", () => {
    expect(PLAYBACK_COMPLETION_THRESHOLD).toBe(0.9);
    const duration = 100;
    expect(89 / duration < PLAYBACK_COMPLETION_THRESHOLD).toBe(true);
    expect(90 / duration >= PLAYBACK_COMPLETION_THRESHOLD).toBe(true);
  });

  it("documents position tolerance past duration", () => {
    expect(PLAYBACK_POSITION_DURATION_TOLERANCE_SECONDS).toBe(2);
    const duration = 50;
    const ok = duration + PLAYBACK_POSITION_DURATION_TOLERANCE_SECONDS;
    expect(ok).toBe(52);
  });
});
