const MARK_PATHS = [
  "M19.17 14.42H35.17L49.58 28.75V38.42H41.58V32L35.17 25.58H30.42Z",
  "M14.42 25.58H22.42V32L28.83 38.42H33.58L44.75 49.58H28.75L14.42 35.17Z",
] as const;

/** Admin glass design system name (sign-in, 404, editor plate, analytics folio). */
export const DXCodeGlassTheme = "DXCodeGlassTheme" as const;

/** Additive root class for DXCodeGlassTheme surfaces — use beside existing `.dxc-*` roots. */
export const dxcGlassThemeClass = "dxc-glass-theme";

/** Compact DXCode interlocking mark for the admin shell. */
export function DxCodeMark({
  className = "",
  size = 32,
  title = "DXCode",
}: {
  className?: string;
  size?: number;
  title?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label={title}
    >
      <title>{title}</title>
      <rect width="64" height="64" rx="12" fill="#080c16" />
      {MARK_PATHS.map((d) => (
        <path key={d} d={d} fill="#ffffff" />
      ))}
    </svg>
  );
}

export function DxCodeWordmark({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  if (compact) {
    return <DxCodeMark className={className} size={32} />;
  }

  return (
    <span
      className={`inline-flex items-center gap-2.5 ${className}`.trim()}
      lang="en"
      dir="ltr"
    >
      <DxCodeMark size={28} />
      <span className="text-lg font-semibold tracking-tight text-gray-900 dark:text-white">
        DXCode
      </span>
    </span>
  );
}
