import {
  describe,
  expect,
  it,
} from "vitest";

import {
  verifyInternalToken,
} from "./internal-token";

import {
  verifyInternalToken as contentToken,
} from "../content-automation/internal-token";

const secret = "synthetic-internal-token-2026";

describe("Central internal authentication policy", () => {
  it("shares one implementation across internal modules", () => {
    expect(contentToken).toBe(verifyInternalToken);
  });

  it("accepts exact token matches", () => {
    expect(
      verifyInternalToken(secret, secret),
    ).toBe(true);
  });

  it.each([
    undefined,
    null,
    false,
    true,
    123,
    "",
    {},
    [],
    [secret],
    "wrong",
    secret + " ",
    " " + secret,
    secret.toUpperCase(),
    secret.slice(0, -1),
    secret + "x",
    "A".repeat(4097),
  ])("rejects invalid supplied token %#", (value) => {
    expect(
      verifyInternalToken(value, secret),
    ).toBe(false);
  });

  it.each([
    undefined,
    null,
    "",
    {},
    [],
    123,
    "A".repeat(4097),
  ])("rejects invalid configured secret %#", (value) => {
    expect(
      verifyInternalToken(secret, value),
    ).toBe(false);
  });

  it("rejects empty credentials even when both match", () => {
    expect(
      verifyInternalToken("", ""),
    ).toBe(false);
  });

  it("accepts valid non-ASCII credentials consistently", () => {
    expect(
      verifyInternalToken(
        "synthetic-آزمایشی",
        "synthetic-آزمایشی",
      ),
    ).toBe(true);
  });

  it("rejects different same-length credentials", () => {
    expect(
      verifyInternalToken(
        "A".repeat(64),
        "B".repeat(64),
      ),
    ).toBe(false);
  });
});
