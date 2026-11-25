"use client";

import { useRouter } from "@/i18n/navigation";
import { cn } from "@/utils";

type Option = { value: string; label: string };

/**
 * Compact native select for enum filters in table headers (GET query params).
 * Preserves other list params and resets page to 1.
 */
export function DxcHeaderParamSelect({
  label,
  param,
  value,
  options,
  basePath,
  preserveParams,
  className,
}: {
  label: string;
  param: string;
  value: string;
  options: Option[];
  basePath: string;
  preserveParams: Record<string, string | undefined>;
  className?: string;
}) {
  const router = useRouter();

  return (
    <label
      className={cn(
        "inline-flex max-w-full flex-col items-stretch gap-0.5",
        className,
      )}
    >
      <span className="text-theme-xs font-medium text-gray-500 dark:text-gray-400">
        {label}
      </span>
      <select
        value={value}
        aria-label={label}
        className="h-7 max-w-[7.5rem] rounded-md border border-gray-200 bg-white px-1.5 text-xs text-gray-700 shadow-theme-xs outline-hidden focus:border-brand-300 focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
        onChange={(e) => {
          const qs = new URLSearchParams();
          for (const [key, v] of Object.entries(preserveParams)) {
            if (!v || key === param || key === "page") continue;
            qs.set(key, v);
          }
          if (e.target.value) qs.set(param, e.target.value);
          qs.set("page", "1");
          const suffix = qs.toString();
          router.push(suffix ? `${basePath}?${suffix}` : basePath);
        }}
      >
        {options.map((opt) => (
          <option key={opt.value || "__all"} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}
