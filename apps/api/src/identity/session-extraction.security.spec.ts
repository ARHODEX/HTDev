import {
  describe,
  expect,
  it,
} from "vitest";

import type { Request } from "express";

import {
  extractSessionToken,
} from "./auth.guard";

import { SESSION_COOKIE_NAME as cookieName } from "./session.service";

const token = "A".repeat(43);
const otherToken = "B".repeat(43);

function request(
  cookies: Record<string, unknown> = {},
  headers: Record<string, unknown> = {},
): Request {
  return {
    cookies,
    headers,
  } as unknown as Request;
}

describe("Strict session extraction", () => {
  it("accepts a valid cookie", () => {
    expect(
      extractSessionToken(
        request({ [cookieName]: token }),
      ),
    ).toBe(token);
  });

  it("accepts a valid bearer token", () => {
    expect(
      extractSessionToken(
        request({}, {
          authorization: `Bearer ${token}`,
        }),
      ),
    ).toBe(token);
  });

  it("accepts a valid BFF token", () => {
    expect(
      extractSessionToken(
        request({}, {
          "x-session-token": token,
        }),
      ),
    ).toBe(token);
  });

  it("returns null without credentials", () => {
    expect(
      extractSessionToken(request()),
    ).toBeNull();
  });

  it.each([
    {},
    [],
    123,
    true,
    "",
    "short",
    "A".repeat(44),
    "A".repeat(42) + "!",
  ])("rejects malformed cookie: %j", (value) => {
    expect(
      extractSessionToken(
        request({ [cookieName]: value }),
      ),
    ).toBeNull();
  });

  it("rejects malformed cookies without credential fallback", () => {
    expect(
      extractSessionToken(
        request(
          { [cookieName]: { invalid: true } },
          {
            authorization: `Bearer ${token}`,
          },
        ),
      ),
    ).toBeNull();
  });

  it("preserves cookie precedence", () => {
    expect(
      extractSessionToken(
        request(
          { [cookieName]: token },
          {
            authorization: `Bearer ${otherToken}`,
          },
        ),
      ),
    ).toBe(token);
  });

  it.each([
    "Bearer short",
    "Basic abc",
    "Bearer ",
    ["Bearer " + token],
    123,
  ])("rejects malformed authorization: %j", (value) => {
    expect(
      extractSessionToken(
        request({}, {
          authorization: value,
          "x-session-token": token,
        }),
      ),
    ).toBeNull();
  });

  it.each([
    "",
    "short",
    {},
    [token],
  ])("rejects malformed BFF token: %j", (value) => {
    expect(
      extractSessionToken(
        request({}, {
          "x-session-token": value,
        }),
      ),
    ).toBeNull();
  });
});
