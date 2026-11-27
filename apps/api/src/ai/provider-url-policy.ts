const OFFICIAL_XAI_BASE =
  "https://api.x.ai/v1";

export function validateXaiBaseUrl(
  raw: unknown,
): string {
  if (
    typeof raw !== "string" ||
    raw.length === 0 ||
    raw.length > 2048
  ) {
    throw new Error("INVALID_XAI_BASE_URL");
  }

  const normalized = raw.trim()
    .replace(/\/$/, "");

  if (normalized !== OFFICIAL_XAI_BASE) {
    throw new Error(
      "XAI_DESTINATION_NOT_ALLOWED",
    );
  }

  return OFFICIAL_XAI_BASE;
}
