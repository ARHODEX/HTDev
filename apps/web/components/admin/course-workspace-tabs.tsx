"use client";

import {
  AdminWorkspaceTabs,
  COURSE_WORKSPACE_TABS,
  type AdminWorkspaceTab,
} from "./admin-workspace-tabs";
import type { ReactNode } from "react";

export { COURSE_WORKSPACE_TABS };
export type CourseWorkspaceTabId = (typeof COURSE_WORKSPACE_TABS)[number]["id"];

export function CourseWorkspaceTabs({
  children,
  defaultTab = "content",
}: {
  children: ReactNode;
  defaultTab?: CourseWorkspaceTabId;
}) {
  return (
    <AdminWorkspaceTabs
      tabs={COURSE_WORKSPACE_TABS as readonly AdminWorkspaceTab[]}
      ariaLabel="بخش‌های ویرایش دوره"
      defaultTab={defaultTab}
    >
      {children}
    </AdminWorkspaceTabs>
  );
}
