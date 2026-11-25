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

/** Toggle sortDir when the same column is clicked; otherwise apply defaultDir. */
export function nextSortState(
  column: string,
  currentSortBy: string | undefined,
  currentSortDir: "asc" | "desc" | undefined,
  defaultDir: "asc" | "desc" = "desc",
): { sortBy: string; sortDir: "asc" | "desc" } {
  if (currentSortBy === column) {
    return {
      sortBy: column,
      sortDir: currentSortDir === "asc" ? "desc" : "asc",
    };
  }
  return { sortBy: column, sortDir: defaultDir };
}

/** Build list URL with sortBy/sortDir and page reset to 1. */
export function buildSortHref(
  basePath: string,
  params: Record<string, string | undefined>,
  column: string,
  currentSortBy: string | undefined,
  currentSortDir: "asc" | "desc" | undefined,
  defaultDir: "asc" | "desc" = "desc",
): string {
  const next = nextSortState(column, currentSortBy, currentSortDir, defaultDir);
  return buildListHref(
    basePath,
    {
      ...params,
      sortBy: next.sortBy,
      sortDir: next.sortDir,
    },
    1,
  );
}