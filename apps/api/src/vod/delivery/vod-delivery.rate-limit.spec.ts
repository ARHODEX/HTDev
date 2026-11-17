import { describe, expect, it } from "vitest";
import { RATE_LIMIT_KEY } from "../../identity/rate-limit.stub";
import {
  VodDeliveryController,
  VodReviewDeliveryController,
} from "./vod-delivery.controller";

describe("vod delivery rate-limit metadata", () => {
  it("marks media and key routes with dedicated vod_ buckets", () => {
    expect(
      Reflect.getMetadata(
        RATE_LIMIT_KEY,
        VodDeliveryController.prototype.masterPlaylist,
      ),
    ).toBe("vod_delivery_media");
    expect(
      Reflect.getMetadata(
        RATE_LIMIT_KEY,
        VodDeliveryController.prototype.contentKey,
      ),
    ).toBe("vod_delivery_key");
    expect(
      Reflect.getMetadata(
        RATE_LIMIT_KEY,
        VodReviewDeliveryController.prototype.contentKey,
      ),
    ).toBe("vod_delivery_key");
    expect(
      Reflect.getMetadata(
        RATE_LIMIT_KEY,
        VodReviewDeliveryController.prototype.segment,
      ),
    ).toBe("vod_delivery_media");
  });
});
