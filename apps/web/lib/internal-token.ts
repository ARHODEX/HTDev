import {
  createHash,
  timingSafeEqual,
} from "node:crypto";

export function verifyInternalToken(
  provided: unknown,
  expected: unknown,
): boolean {
  if (
    typeof provided !== "string" ||
    typeof expected !== "string" ||
    !provided ||
    !expected ||
    provided.length > 4096 ||
    expected.length > 4096
  ) {
    return false;
  }

  const actualHash = createHash("sha256")
    .update(provided, "utf8")
    .digest();

  const expectedHash = createHash("sha256")
    .update(expected, "utf8")
    .digest();

  return timingSafeEqual(
    actualHash,
    expectedHash,
  );
}
