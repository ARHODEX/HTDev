import { describe, expect, it } from "vitest";
import { RATE_LIMIT_KEY } from "../../identity/rate-limit.stub";
import { PlaybackSessionController } from "./playback-session.controller";

describe("playback session rate-limit metadata", () => {
  it("marks create/validate/key-authz with dedicated buckets", () => {
    const createBucket = Reflect.getMetadata(
      RATE_LIMIT_KEY,
      PlaybackSessionController.prototype.create,
    );
    const validateBucket = Reflect.getMetadata(
      RATE_LIMIT_KEY,
      PlaybackSessionController.prototype.validate,
    );
    const keyBucket = Reflect.getMetadata(
      RATE_LIMIT_KEY,
      PlaybackSessionController.prototype.authorizeKey,
    );
    expect(createBucket).toBe("vod_session_create");
    expect(validateBucket).toBe("vod_session_validate");
    expect(keyBucket).toBe("vod_session_validate");
  });
});
