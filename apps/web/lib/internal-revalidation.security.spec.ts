import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const mocks = vi.hoisted(() => ({
  purgeScopes: vi.fn(),
}));

vi.mock("./site-cache", () => ({
  purgeScopes: mocks.purgeScopes,
}));

import { POST } from "../app/api/internal/revalidate/route";

import {
  readBoundedInternalJson,
} from "./internal-request-body";

const secret =
  "synthetic-internal-security-test-token";

function request(
  body: string,
  token: string | null = secret,
  extraHeaders: Record<string, string> = {},
) {
  const headers = new Headers({
    "Content-Type": "application/json",
    ...extraHeaders,
  });

  if (token !== null) {
    headers.set("x-internal-token", token);
  }

  return new Request(
    "https://dxcode.ir/api/internal/revalidate",
    {
      method: "POST",
      headers,
      body,
    },
  );
}

describe("Internal revalidation security", () => {
  beforeEach(() => {
    vi.stubEnv(
      "INTERNAL_SECURITY_TOKEN",
      secret,
    );

    mocks.purgeScopes.mockReset();
    mocks.purgeScopes.mockReturnValue(1);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects missing credentials", async () => {
    const res = await POST(
      request("{}", null),
    );

    expect(res.status).toBe(401);

    expect(
      mocks.purgeScopes,
    ).not.toHaveBeenCalled();
  });

  it("rejects incorrect credentials", async () => {
    const res = await POST(
      request("{}", "wrong-token"),
    );

    expect(res.status).toBe(401);

    expect(
      mocks.purgeScopes,
    ).not.toHaveBeenCalled();
  });

  it("fails closed without configured secret", async () => {
    vi.stubEnv(
      "INTERNAL_SECURITY_TOKEN",
      "",
    );

    const res = await POST(
      request("{}"),
    );

    expect(res.status).toBe(401);
  });

  it("accepts authorized journal revalidation", async () => {
    const res = await POST(
      request('{"scopes":["journal"]}'),
    );

    expect(res.status).toBe(200);

    expect(
      mocks.purgeScopes,
    ).toHaveBeenCalledWith(["journal"]);
  });

  it("preserves default journal revalidation", async () => {
    const res = await POST(
      request("{}"),
    );

    expect(res.status).toBe(200);

    expect(
      mocks.purgeScopes,
    ).toHaveBeenCalledWith(["journal"]);
  });

  it("deduplicates valid scopes", async () => {
    const res = await POST(
      request(
        '{"scopes":["journal","home","journal"]}',
      ),
    );

    expect(res.status).toBe(200);

    expect(
      mocks.purgeScopes,
    ).toHaveBeenCalledWith([
      "journal",
      "home",
    ]);
  });

  it.each([
    '{"scopes":["unknown"]}',
    '{"scopes":["journal","unknown"]}',
    '{"scopes":[]}',
    '{"scopes":"journal"}',
    '{"scopes":[1]}',
    '{"unexpected":true}',
    '[]',
    'null',
    'invalid-json',
  ])("rejects invalid payload %#", async (body) => {
    const res = await POST(
      request(body),
    );

    expect(res.status).toBe(400);

    expect(
      mocks.purgeScopes,
    ).not.toHaveBeenCalled();
  });

  it("rejects oversized declared bodies", async () => {
    const res = await POST(
      request(
        "{}",
        secret,
        {
          "content-length": "4097",
        },
      ),
    );

    expect(res.status).toBe(413);

    expect(
      mocks.purgeScopes,
    ).not.toHaveBeenCalled();
  });

  it("rejects oversized bodies without content length", async () => {
    const res = await POST(
      request(
        JSON.stringify({
          scopes: [
            "A".repeat(5000),
          ],
        }),
      ),
    );

    expect(res.status).toBe(413);

    expect(
      mocks.purgeScopes,
    ).not.toHaveBeenCalled();
  });

  it("prevents caching authenticated responses", async () => {
    const res = await POST(
      request("{}"),
    );

    expect(
      res.headers.get("cache-control"),
    ).toBe("no-store");
  });

  it("prevents caching unauthorized responses", async () => {
    const res = await POST(
      request("{}", null),
    );

    expect(
      res.headers.get("cache-control"),
    ).toBe("no-store");
  });

  it("cancels oversized streaming request bodies", async () => {
    const cancel = vi.fn();

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          new Uint8Array(4097),
        );
      },
      cancel,
    });

    const req = {
      body: stream,
      headers: new Headers(),
    } as Request;

    await expect(
      readBoundedInternalJson(req),
    ).rejects.toThrow("BODY_TOO_LARGE");

    expect(cancel).toHaveBeenCalledTimes(1);
  });
});
