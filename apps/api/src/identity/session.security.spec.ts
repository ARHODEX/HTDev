import { describe, expect, it, vi } from "vitest";
import { SessionService } from "./session.service";
import { AuthGuard } from "./auth.guard";

function setup() {
  const findUnique = vi.fn();
  const updateMany = vi.fn().mockResolvedValue({ count: 1 });
  const create = vi.fn().mockResolvedValue({ id: "test-session" });

  const service = new SessionService({
    session: { findUnique, updateMany, create },
  } as never);

  return { service, findUnique, updateMany, create };
}

describe("Session security", () => {
  it("generates correctly formatted tokens", () => {
    const { service } = setup();

    expect(service.createRawToken()).toMatch(
      /^[A-Za-z0-9_-]{43}$/,
    );
  });

  it("generates distinct tokens", () => {
    const { service } = setup();

    const tokens = Array.from(
      { length: 100 },
      () => service.createRawToken(),
    );

    expect(new Set(tokens).size).toBe(100);
  });

  it("stores only the session token hash", async () => {
    const { service, create } = setup();

    const result = await service.createSession({
      userId: "test-user",
    });

    expect(create).toHaveBeenCalledTimes(1);

    const args = create.mock.calls[0]?.[0];

    if (!args) {
      throw new Error("Missing session creation arguments");
    }

    const data = args.data;

    expect(data.tokenHash).toBe(
      service.hash(result.rawToken),
    );

    expect(data.tokenHash).not.toBe(result.rawToken);
    expect(data.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(data).not.toHaveProperty("rawToken");
  });

  it("rejects malformed tokens before database lookup", async () => {
    const { service, findUnique } = setup();

    for (const token of [
      "",
      "invalid",
      "A".repeat(42),
      "A".repeat(44),
      "A".repeat(42) + "!",
      "A".repeat(10000),
    ]) {
      expect(
        await service.findValidSession(token),
      ).toBeNull();
    }

    expect(findUnique).not.toHaveBeenCalled();
  });

  it("rejects unknown sessions", async () => {
    const { service, findUnique } = setup();

    findUnique.mockResolvedValue(null);

    expect(
      await service.findValidSession(service.createRawToken()),
    ).toBeNull();
  });

  it("rejects revoked sessions", async () => {
    const { service, findUnique } = setup();

    findUnique.mockResolvedValue({
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
    });

    expect(
      await service.findValidSession(service.createRawToken()),
    ).toBeNull();
  });

  it("rejects expired sessions", async () => {
    const { service, findUnique } = setup();

    findUnique.mockResolvedValue({
      revokedAt: null,
      expiresAt: new Date(Date.now() - 1000),
    });

    expect(
      await service.findValidSession(service.createRawToken()),
    ).toBeNull();
  });

  it("accepts a valid active session", async () => {
    const { service, findUnique } = setup();

    const row = {
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60000),
    };

    findUnique.mockResolvedValue(row);

    expect(
      await service.findValidSession(service.createRawToken()),
    ).toEqual(row);
  });

  it("revokes sessions using the hashed token", async () => {
    const { service, updateMany } = setup();

    const token = service.createRawToken();

    await service.revokeByRawToken(token);

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        tokenHash: service.hash(token),
        revokedAt: null,
      },
      data: {
        revokedAt: expect.any(Date),
      },
    });
  });

  it("rejects invalid sessions in AuthGuard", async () => {
    const { service, findUnique } = setup();

    findUnique.mockResolvedValue(null);

    const guard = new AuthGuard(service);

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({
          headers: {
            authorization:
              `Bearer ${service.createRawToken()}`,
          },
          cookies: {},
        }),
      }),
    } as never;

    await expect(
      guard.canActivate(context),
    ).rejects.toMatchObject({ status: 401 });
  });
});
