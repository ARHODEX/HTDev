import Link from "next/link";
import type { ReactNode } from "react";

export type DataTableColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
};

export function AdminDataTable<T extends { id: string }>({
  columns,
  rows,
  empty,
  caption,
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  empty?: ReactNode;
  caption?: string;
}) {
  if (rows.length === 0) {
    return <>{empty}</>;
  }
  return (
    <div className="dxc-table-wrap">
      <table className="dxc-table">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.id} scope="col" className={col.className}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((col) => (
                <td key={col.id} className={col.className}>
                  {col.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminPagination({
  page,
  totalPages,
  total,
  buildHref,
}: {
  page: number;
  totalPages: number;
  total: number;
  buildHref: (page: number) => string;
}) {
  if (totalPages <= 1) {
    return (
      <p className="dxc-pagination__meta">
        {total.toLocaleString("fa-IR")} مورد
      </p>
    );
  }
  const prev = page > 1 ? page - 1 : null;
  const next = page < totalPages ? page + 1 : null;
  return (
    <nav className="dxc-pagination" aria-label="صفحه‌بندی">
      <p className="dxc-pagination__meta">
        صفحه {page.toLocaleString("fa-IR")} از{" "}
        {totalPages.toLocaleString("fa-IR")} · {total.toLocaleString("fa-IR")}{" "}
        مورد
      </p>
      <div className="dxc-pagination__actions">
        {prev ? (
          <Link href={buildHref(prev)} className="dxc-pagination__btn">
            قبلی
          </Link>
        ) : (
          <span className="dxc-pagination__btn is-disabled">قبلی</span>
        )}
        {next ? (
          <Link href={buildHref(next)} className="dxc-pagination__btn">
            بعدی
          </Link>
        ) : (
          <span className="dxc-pagination__btn is-disabled">بعدی</span>
        )}
      </div>
    </nav>
  );
}

export function AdminFilterBar({ children }: { children: ReactNode }) {
  return <form className="dxc-filter-bar" method="get">{children}</form>;
}
