/** Remove finance-only fields from all general instructor read/mutation responses. */
export function redactInstructorFinance(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactInstructorFinance);
  if (!value || typeof value !== "object") return value;
  const row = value as Record<string, unknown>;
  if (Array.isArray(row.items)) return { ...row, items: row.items.map(redactInstructorFinance) };
  const result = { ...row };
  for (const key of ["commissionBps", "wallet"]) {
    if (key in result) result[key] = null;
  }
  for (const key of ["bankAccounts", "withdrawals", "ledgerEntries"]) {
    if (key in result) result[key] = [];
  }
  if (row._count && typeof row._count === "object") {
    const counts = { ...(row._count as Record<string, unknown>) };
    if ("withdrawals" in counts) counts.withdrawals = null;
    result._count = counts;
  }
  result.financeRedacted = true;
  return result;
}
