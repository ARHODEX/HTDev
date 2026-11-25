import { NextResponse } from "next/server";
import type { CacheScope } from "../../../../lib/cache-tags";
import { purgeScopes } from "../../../../lib/site-cache";
import { verifyInternalToken } from "../../../../lib/internal-token";
import { readBoundedInternalJson } from "../../../../lib/internal-request-body";

export const runtime = "nodejs";

const ALLOWED: CacheScope[] = [
  "journal",
  "topics",
  "courses",
  "home",
  "paths",
  "chrome",
];

function reply(
  body: Record<string, unknown>,
  status = 200,
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(req: Request) {
  const expected =
    process.env.INTERNAL_SECURITY_TOKEN?.trim();

  const token = req.headers.get(
    "x-internal-token",
  );

  if (!verifyInternalToken(token, expected)) {
    return reply(
      { error: "unauthorized" },
      401,
    );
  }

  let body: unknown;

  try {
    body = await readBoundedInternalJson(
      req,
      4096,
    );
  } catch (error) {
    const oversized =
      error instanceof Error &&
      error.message === "BODY_TOO_LARGE";

    return reply(
      {
        error: oversized
          ? "body_too_large"
          : "invalid_json",
      },
      oversized ? 413 : 400,
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body)
  ) {
    return reply(
      { error: "invalid_body" },
      400,
    );
  }

  const data = body as Record<string, unknown>;

  if (
    Object.keys(data).some(
      (key) => key !== "scopes",
    )
  ) {
    return reply(
      { error: "unknown_fields" },
      400,
    );
  }

  let scopes: CacheScope[] = ["journal"];

  if (data.scopes !== undefined) {
    const requested = data.scopes;

    if (
      !Array.isArray(requested) ||
      requested.length === 0 ||
      requested.length > ALLOWED.length ||
      requested.some(
        (scope) =>
          typeof scope !== "string" ||
          !ALLOWED.includes(
            scope as CacheScope,
          ),
      )
    ) {
      return reply(
        { error: "invalid_scopes" },
        400,
      );
    }

    scopes = [
      ...new Set(requested as CacheScope[]),
    ];
  }

  const purged = purgeScopes(scopes);

  return reply({
    ok: true,
    purged,
  });
}
