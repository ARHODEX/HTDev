export const MAX_PROVIDER_JSON_BYTES =
  2 * 1024 * 1024;

export const MAX_PROVIDER_ERROR_BYTES =
  16 * 1024;

export async function readProviderText(
  response: Response,
  maxBytes: number,
): Promise<string> {
  if (
    !Number.isSafeInteger(maxBytes) ||
    maxBytes <= 0 ||
    maxBytes > MAX_PROVIDER_JSON_BYTES
  ) {
    throw new Error(
      "INVALID_PROVIDER_RESPONSE_LIMIT",
    );
  }

  const declared = response.headers.get(
    "content-length",
  );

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

    throw new Error(
      "PROVIDER_RESPONSE_TOO_LARGE",
    );
  }

  if (!response.body) return "";

  const reader = response.body.getReader();

  let total = 0;
  let completed = false;

  const chunks: Uint8Array[] = [];

  try {
    while (true) {
      const chunk = await reader.read();

      if (chunk.done) {
        completed = true;
        break;
      }

      total += chunk.value.byteLength;

      if (total > maxBytes) {
        throw new Error(
          "PROVIDER_RESPONSE_TOO_LARGE",
        );
      }

      chunks.push(chunk.value);
    }

    const bytes = new Uint8Array(total);

    let offset = 0;

    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }

    return new TextDecoder(
      "utf-8",
      { fatal: true },
    ).decode(bytes);
  } finally {
    if (!completed) {
      await reader.cancel()
        .catch(() => undefined);
    }

    reader.releaseLock();
  }
}

export async function readProviderJson(
  response: Response,
): Promise<unknown> {
  const contentType = (
    response.headers.get("content-type") ?? ""
  ).split(";")[0]!.trim().toLowerCase();

  if (
    contentType !== "application/json" &&
    !contentType.endsWith("+json")
  ) {
    await response.body?.cancel()
      .catch(() => undefined);

    throw new Error(
      "INVALID_PROVIDER_CONTENT_TYPE",
    );
  }

  const text = await readProviderText(
    response,
    MAX_PROVIDER_JSON_BYTES,
  );

  return JSON.parse(text) as unknown;
}
