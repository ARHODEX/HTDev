import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export function DxcPagination({
  page,
  totalPages,
  buildHref,
}: {
  page: number;
  totalPages: number;
  buildHref: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  const prev = page > 1 ? page - 1 : null;
  const next = page < totalPages ? page + 1 : null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {prev ? (
        <Link href={buildHref(prev)}>
          <Button variant="outline" size="sm" type="button">
            صفحه قبل
          </Button>
        </Link>
      ) : null}
      <span className="text-sm text-gray-500 dark:text-gray-400">
        صفحه {page.toLocaleString("fa-IR")} از{" "}
        {totalPages.toLocaleString("fa-IR")}
      </span>
      {next ? (
        <Link href={buildHref(next)}>
          <Button variant="outline" size="sm" type="button">
            صفحه بعد
          </Button>
        </Link>
      ) : null}
    </div>
  );
}