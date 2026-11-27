import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { IdentityService } from "./identity.service";
import { normalizePhone } from "./normalization";

function setup(existingUser: unknown = null) {
  const findUnique = vi.fn()
    .mockResolvedValue(existingUser);

  const findFirst = vi.fn()
    .mockResolvedValue(null);

  const create = vi.fn();
  const update = vi.fn();

  const consumeChallenge = vi.fn()
    .mockResolvedValue({
      ok: false,
      reason: "invalid_code",
    });

  const createSession = vi.fn();

  const sendVerificationCode = vi.fn();

  const service = new IdentityService(
    {
      user: {
        findUnique,
        findFirst,
        create,
        update,
      },
    } as never,
    { createSession } as never,
    { consumeChallenge } as never,
    { sendVerificationCode } as never,
  );

  return {
    service,
    findUnique,
    findFirst,
    create,
    update,
    consumeChallenge,
    createSession,
    sendVerificationCode,
  };
}

const input = {
  phone: "09120000000",
  challengeId: "security-test-challenge",
  code: "123456",
};

describe("Account enumeration security", () => {
  it("rejects invalid OTP without looking up accounts", async () => {
    const state = setup();

    await expect(
      state.service.verifyOtp(input, {}),
    ).rejects.toMatchObject({
      status: 401,
    });

    expect(state.findUnique).not.toHaveBeenCalled();
    expect(state.findFirst).not.toHaveBeenCalled();
    expect(state.createSession).not.toHaveBeenCalled();
  });

  it("returns the same rejection for an existing account", async () => {
    const state = setup({
      id: "synthetic-user",
      role: "STUDENT",
    });

    await expect(
      state.service.verifyOtp(input, {}),
    ).rejects.toMatchObject({
      status: 401,
    });

    expect(state.findUnique).not.toHaveBeenCalled();
    expect(state.createSession).not.toHaveBeenCalled();
  });

  it("does not disclose duplicate usernames before OTP verification", async () => {
    const state = setup();

    state.findFirst.mockResolvedValue({
      id: "existing-username",
    });

    await expect(
      state.service.verifyOtp({
        ...input,
        username: "teststudent",
        displayName: "Security Test",
        email: "student@example.invalid",
      }, {}),
    ).rejects.toMatchObject({
      status: 401,
    });

    expect(state.findFirst).not.toHaveBeenCalled();
    expect(state.create).not.toHaveBeenCalled();
  });

  it("does not create a session after failed OTP", async () => {
    const state = setup();

    await expect(
      state.service.verifyOtp(input, {}),
    ).rejects.toMatchObject({
      status: 401,
    });

    expect(state.createSession).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
  });

  it("preserves registration requirement after valid OTP", async () => {
    const state = setup();

    state.consumeChallenge.mockResolvedValue({
      ok: true,
      challenge: {
        id: "synthetic-challenge",
      },
    });

    await expect(
      state.service.verifyOtp(input, {}),
    ).rejects.toMatchObject({
      status: 409,
    });

    expect(state.findUnique).toHaveBeenCalledTimes(1);
    expect(state.createSession).not.toHaveBeenCalled();
  });

  it("normalizes Persian digits before OTP verification", async () => {
    const state = setup();

    await expect(
      state.service.verifyOtp({
        ...input,
        code: "۱۲۳۴۵۶",
      }, {}),
    ).rejects.toMatchObject({
      status: 401,
    });

    expect(state.consumeChallenge)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          code: "123456",
        }),
      );
  });
});

describe("Phone normalization security", () => {
  it.each([
    "09120000000",
    "+989120000000",
    "00989120000000",
    "989120000000",
    "۰۹۱۲۰۰۰۰۰۰۰",
    "٠٩١٢٠٠٠٠٠٠٠",
    "0912-000-0000",
    "0912 000 0000",
  ])("normalizes equivalent destinations: %s", (phone) => {
    expect(normalizePhone(phone))
      .toBe("09120000000");
  });

  it.each([
    "",
    "123",
    "09120000000abc",
    "091200000000",
    "+449120000000",
    "invalid",
  ])("rejects invalid destinations: %s", (phone) => {
    expect(normalizePhone(phone)).toBeNull();
  });
});
