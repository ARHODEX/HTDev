import { describe, expect, it } from "vitest";
import { CLIENT_EVENT_NAMES, ONLINE_WINDOW_MS } from "./analytics.constants";

describe("product analytics constants", () => {
  it("keeps financial events out of the client allow-list", () => {
    expect(CLIENT_EVENT_NAMES).not.toContain("payment_succeeded");
    expect(CLIENT_EVENT_NAMES).not.toContain("payment_failed");
    expect(CLIENT_EVENT_NAMES).toContain("page_view");
    expect(CLIENT_EVENT_NAMES).toContain("heartbeat");
  });

  it("defines a five-minute online window", () => {
    expect(ONLINE_WINDOW_MS).toBe(5 * 60 * 1000);
  });
});
