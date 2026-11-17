"use client";

import type { AdminCustomerListItem } from "../../lib/admin";

function csvCell(value: string | number): string {
  const text = String(value);
  const safe =
    typeof value === "string" && /^[\s\u0000-\u001f]*[=+\-@]/.test(text)
      ? `'${text}`
      : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function CustomersExportButton({
  items,
}: {
  items: AdminCustomerListItem[];
}) {
  function download() {
    const header = [
      "id",
      "username",
      "display_name",
      "email",
      "role",
      "order_count",
      "paid_order_count",
      "total_spend_toman",
      "enrollment_count",
      "ticket_count",
      "created_at",
    ];
    const rows = items.map((u) => [
      u.id,
      u.username,
      u.displayName,
      u.email,
      u.role,
      u.orderCount,
      u.paidOrderCount,
      u.totalSpendToman,
      u.enrollmentCount,
      u.ticketCount,
      u.createdAt,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `dxcode-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <button type="button" className="admin-range__submit" onClick={download}>
      دریافت CSV
    </button>
  );
}
