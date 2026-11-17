import Link from "next/link";
import type { AdminSignalItem } from "./types";
import { AdminStatusIndicator } from "./primitives";

const STATUS_LABEL: Record<AdminSignalItem["status"], string> = {
  ok: "پایدار",
  attention: "نیازمند توجه",
  critical: "بحرانی",
  unknown: "نامشخص",
  unavailable: "در دسترس نیست",
};

export function AdminSignalRail({ items }: { items: AdminSignalItem[] }) {
  if (items.length === 0) return null;

  return (
    <div className="dxc-signal-rail" role="region" aria-label="وضعیت عملیاتی">
      <p className="dxc-signal-rail__title">سیگنال عملیات</p>
      <ul className="dxc-signal-rail__list">
        {items.map((item) => {
          const content = (
            <>
              <AdminStatusIndicator status={item.status} />
              <span className="dxc-signal-rail__label">{item.label}</span>
              {typeof item.count === "number" ? (
                <span className="dxc-signal-rail__count">
                  {item.count.toLocaleString("fa-IR")}
                </span>
              ) : (
                <span className="dxc-signal-rail__meta">
                  {STATUS_LABEL[item.status]}
                </span>
              )}
            </>
          );
          return (
            <li key={item.id}>
              {item.href ? (
                <Link
                  href={item.href}
                  className="dxc-signal-rail__item"
                  title={item.detail || item.label}
                >
                  {content}
                </Link>
              ) : (
                <span
                  className="dxc-signal-rail__item dxc-signal-rail__item--static"
                  title={item.detail || item.label}
                >
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
