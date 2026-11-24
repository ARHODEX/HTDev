import { describe, expect, it } from "vitest";
import { parseRedisConnection } from "./redis-connection.js";

describe("parseRedisConnection", () => {
  it("defaults host/port without db", () => {
    expect(parseRedisConnection("redis://127.0.0.1:6379")).toMatchObject({
      host: "127.0.0.1",
      port: 6379,
      maxRetriesPerRequest: null,
    });
    expect(parseRedisConnection("redis://127.0.0.1:6379").db).toBeUndefined();
  });

  it("parses pathname database index for staging isolation", () => {
    expect(parseRedisConnection("redis://127.0.0.1:6379/15")).toMatchObject({
      host: "127.0.0.1",
      port: 6379,
      db: 15,
    });
  });

  it("parses password", () => {
    expect(
      parseRedisConnection("redis://:s3cret@127.0.0.1:6380/2"),
    ).toMatchObject({
      host: "127.0.0.1",
      port: 6380,
      password: "s3cret",
      db: 2,
    });
  });
});
