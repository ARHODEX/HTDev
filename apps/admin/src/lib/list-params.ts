export function parsePage(value: string | undefined, fallback = 1): number {
  return Math.max(1, Number(value || String(fallback)) || fallback);
}

export function parsePageSize(
  value: string | undefined,
  fallback = 20,
  max = 100,
): number {
  return Math.min(max, Math.max(1, Number(value || String(fallback)) || fallback));
}

export function buildListHref(
  basePath: string,
  params: Record<string, string | undefined>,
  page: number,
): string {
  const qs = new URLSearchParams();
  for (const [key, v] of Object.entries(params)) {
    if (v) qs.set(key, v);
  }
  qs.set("page", String(page));
  const suffix = qs.toString();
  return suffix ? `${basePath}?${suffix}` : basePath;
}