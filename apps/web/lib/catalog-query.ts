export const CATALOG_SORTS = ["catalog", "newest", "price_asc", "price_desc", "title"] as const;
export function catalogQuery(raw: Record<string, string | string[] | undefined>) {
  const input: Record<string, string | undefined> = Object.fromEntries(Object.entries(raw).map(([key,value]) => [key, Array.isArray(value) ? value[0] : value]));
  const page = Number(input.page ?? "1");
  const invalid = Object.values(raw).some(Array.isArray) || !Number.isSafeInteger(page) || page < 1 || page > 100000 || (input.q?.length ?? 0) > 120 || [input.category,input.topic,input.level].some(value => (value?.length ?? 0) > 80) || Boolean(input.offer && !["FREE","PAID","PRE_SALE","COMING_SOON"].includes(input.offer)) || Boolean(input.sort && !CATALOG_SORTS.includes(input.sort as typeof CATALOG_SORTS[number]));
  const clean = (value: string | undefined, max: number) => value?.trim().slice(0,max) || undefined;
  return { invalid, page: Number.isSafeInteger(page) && page > 0 && page <= 100000 ? page : 1, q: clean(input.q,120), category: clean(input.category,80), topic: clean(input.topic,80), level: clean(input.level,80), offer: ["FREE","PAID","PRE_SALE","COMING_SOON"].includes(input.offer ?? "") ? input.offer : undefined, sort: CATALOG_SORTS.includes(input.sort as typeof CATALOG_SORTS[number]) ? input.sort : "catalog" };
}
