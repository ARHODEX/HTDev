import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export async function DxcPagination({
  page,
  totalPages,
  buildHref,
}: {
  page: number;
  totalPages: number;
  buildHref: (page: number) => string;
}) {
  const locale = await getLocale();

  if (totalPages <= 1) return null;
  const prev = page > 1 ? page - 1 : null;
  const next = page < totalPages ? page + 1 : null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {prev ? (
        <Link href={buildHref(prev)}>
          <Button variant="outline" size="sm" type="button">
            {copy(locale, "md871a60ab484")}</Button>
        </Link>
      ) : null}
      <span className="text-sm text-gray-500 dark:text-gray-400">
        {copy(locale, "m58210d64d8a1")}{page.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} {copy(locale, "m9aeccd708e7e")}{" "}
        {totalPages.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
      </span>
      {next ? (
        <Link href={buildHref(next)}>
          <Button variant="outline" size="sm" type="button">
            {copy(locale, "m8eb49c4d6ce9")}</Button>
        </Link>
      ) : null}
    </div>
  );
}