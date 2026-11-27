export async function readCheckoutUpstream(
  response: Response,
): Promise<Record<string, unknown>> {
  const maxBytes = 64 * 1024;

  const declared = response.headers.get(
    "content-length",
  );

  const contentType = (
    response.headers.get("content-type") ?? ""
  ).split(";")[0]!.trim().toLowerCase();

  if (
    contentType !== "application/json" &&
    !contentType.endsWith("+json")
  ) {
    await response.body?.cancel()
      .catch(() => undefined);

    throw new Error("INVALID_UPSTREAM_CONTENT_TYPE");
  }

  if (
    declared !== null &&
    (
      !/^[0-9]+$/.test(declared) ||
      !Number.isSafeInteger(Number(declared)) ||
      Number(declared) > maxBytes
    )
  ) {
    await response.body?.cancel()
      .catch(() => undefined);

    throw new Error("UPSTREAM_RESPONSE_TOO_LARGE");
  }

  if (!response.body) {
    throw new Error("EMPTY_UPSTREAM_RESPONSE");
  }

  const reader = response.body.getReader();

  const chunks: Uint8Array[] = [];

  let total = 0;
  let completed = false;

  try {
    while (true) {
      const result = await reader.read();

      if (result.done) {
        completed = true;
        break;
      }

      total += result.value.byteLength;

      if (total > maxBytes) {
        throw new Error("UPSTREAM_RESPONSE_TOO_LARGE");
      }

      chunks.push(result.value);
    }

    const bytes = new Uint8Array(total);

    let offset = 0;

    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const text = new TextDecoder(
      "utf-8",
      { fatal: true },
    ).decode(bytes);

    const parsed: unknown = JSON.parse(text);

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error("INVALID_UPSTREAM_RESPONSE");
    }

    return parsed as Record<string, unknown>;
  } finally {
    if (!completed) {
      await reader.cancel()
        .catch(() => undefined);
    }

    reader.releaseLock();
  }
}
