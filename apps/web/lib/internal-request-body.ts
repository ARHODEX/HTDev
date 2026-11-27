export async function readBoundedInternalJson(
  request: Request,
  maxBytes = 4096,
): Promise<unknown> {
  const length = request.headers.get(
    "content-length",
  );

  if (
    length !== null &&
    (
      !/^[0-9]+$/.test(length) ||
      !Number.isSafeInteger(Number(length)) ||
      Number(length) > maxBytes
    )
  ) {
    throw new Error("BODY_TOO_LARGE");
  }

  if (!request.body) return {};

  const reader = request.body.getReader();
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
        throw new Error("BODY_TOO_LARGE");
      }

      chunks.push(result.value);
    }

    if (total === 0) return {};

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

    return JSON.parse(text) as unknown;
  } finally {
    if (!completed) {
      await reader.cancel().catch(
        () => undefined,
      );
    }

    reader.releaseLock();
  }
}
