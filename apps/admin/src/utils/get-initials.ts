export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2);
  // Prefer letters from the first two tokens without forcing Latin uppercasing
  // (Persian names should keep their original script).
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`;
}
