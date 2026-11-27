import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("./session", () => ({ getSessionToken: async () => "controlled-session" }));
import { fetchMyTickets } from "./tickets";
import { fetchMySpotAccess } from "./spotplayer";

describe("student data distinguishes empty results from unavailable data", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("preserves successful empty ticket and course results", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [], freeEnrollments: [] })));
    expect(await fetchMyTickets()).toEqual([]);
    expect(await fetchMySpotAccess()).toMatchObject({ items: [] });
  });
  it("does not turn server failures into empty account history", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({}, { status: 503 })));
    expect(await fetchMyTickets()).toBeNull();
    expect(await fetchMySpotAccess()).toBeNull();
  });
  it("treats network interruptions and malformed responses as unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await fetchMyTickets()).toBeNull();
    expect(await fetchMySpotAccess()).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({})));
    expect(await fetchMyTickets()).toBeNull();
    expect(await fetchMySpotAccess()).toBeNull();
  });
});
