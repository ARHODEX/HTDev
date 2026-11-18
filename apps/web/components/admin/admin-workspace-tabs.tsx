"use client";

import { useState, type ReactNode } from "react";

export type AdminWorkspaceTab = {
  id: string;
  label: string;
};

export const COURSE_WORKSPACE_TABS = [
  { id: "content", label: "اطلاعات دوره" },
  { id: "taxonomy", label: "دسته و مدرس" },
  { id: "offer", label: "قیمت و انتشار" },
  { id: "details", label: "مشخصات" },
  { id: "media", label: "رسانه و پخش" },
  { id: "seo", label: "سئو" },
  { id: "curriculum", label: "سرفصل و جلسات" },
  { id: "notes", label: "نکات خرید" },
] as const satisfies readonly AdminWorkspaceTab[];

export const ARTICLE_WORKSPACE_TABS = [
  { id: "content", label: "محتوا" },
  { id: "taxonomy", label: "طبقه‌بندی" },
  { id: "publish", label: "انتشار" },
  { id: "media", label: "رسانه" },
  { id: "seo", label: "سئو" },
] as const satisfies readonly AdminWorkspaceTab[];

export const PATH_WORKSPACE_TABS = [
  { id: "content", label: "محتوا" },
  { id: "publish", label: "انتشار" },
  { id: "media", label: "رسانه" },
  { id: "steps", label: "گام‌ها" },
] as const satisfies readonly AdminWorkspaceTab[];

export const PATH_CREATE_WORKSPACE_TABS = [
  { id: "content", label: "محتوا" },
  { id: "publish", label: "انتشار" },
  { id: "media", label: "رسانه" },
] as const satisfies readonly AdminWorkspaceTab[];

export const TRAFFIC_WORKSPACE_TABS = [
  { id: "log", label: "لاگ بازدید" },
  { id: "summary", label: "خلاصه" },
  { id: "pages", label: "صفحات" },
] as const satisfies readonly AdminWorkspaceTab[];

export const COURSE_PERFORMANCE_TABS = [
  { id: "summary", label: "خلاصه" },
  { id: "courses", label: "دوره‌ها" },
  { id: "buyers", label: "خریداران" },
  { id: "limits", label: "محدودیت‌ها" },
] as const satisfies readonly AdminWorkspaceTab[];

export const CUSTOMER_WORKSPACE_TABS = [
  { id: "overview", label: "نمای کلی" },
  { id: "edit", label: "ویرایش" },
  { id: "orders", label: "سفارش‌ها" },
  { id: "enrollments", label: "ثبت‌نام‌ها" },
  { id: "entitlements", label: "دسترسی" },
  { id: "tickets", label: "تیکت‌ها" },
  { id: "activity", label: "فعالیت" },
] as const satisfies readonly AdminWorkspaceTab[];

export const INSTRUCTOR_WORKSPACE_TABS = [
  { id: "profile", label: "هویت" },
  { id: "courses", label: "دوره‌ها" },
  { id: "reviews", label: "بازبینی" },
  { id: "finance", label: "مالی" },
  { id: "withdrawals", label: "برداشت" },
  { id: "ledger", label: "دفترکل" },
] as const satisfies readonly AdminWorkspaceTab[];

export function AdminWorkspaceTabs({
  tabs,
  ariaLabel,
  children,
  defaultTab,
}: {
  tabs: readonly AdminWorkspaceTab[];
  ariaLabel: string;
  children: ReactNode;
  defaultTab?: string;
}) {
  const initial = defaultTab ?? tabs[0]?.id ?? "content";
  const [tab, setTab] = useState(initial);

  return (
    <>
      <nav
        className="admin-course-workspace__nav"
        aria-label={ariaLabel}
        role="tablist"
      >
        {tabs.map((item) => {
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`workspace-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`workspace-panel-${item.id}`}
              className={
                selected
                  ? "admin-course-workspace__tab is-active"
                  : "admin-course-workspace__tab"
              }
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
      <div className="admin-course-workspace" data-active-tab={tab}>
        {children}
      </div>
    </>
  );
}
