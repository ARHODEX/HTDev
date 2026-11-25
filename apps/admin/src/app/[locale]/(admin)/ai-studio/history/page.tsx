import {
  DxcBadge,
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { fetchAiStudioJobs, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/history");
  const data = await fetchAiStudioJobs();
  const items = data?.items ?? [];
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="تاریخچه جاب‌ها"
        description="جاب‌های واقعی موتور AI Studio."
      />
      <DxcPanel>
        {!data ? (
          <DxcErrorState title="بارگذاری جاب‌ها ناموفق بود" />
        ) : items.length === 0 ? (
          <DxcEmptyState title="جابی ثبت نشده" />
        ) : (
          <DxcDataTable headers={["نوع", "وضعیت", "مدل", "ایجاد"]}>
            {items.map((j) => (
              <DxcRow
                key={j.id}
                cells={[
                  j.type,
                  <DxcBadge key="s" variant="light" color="primary" size="sm">
                    {j.status}
                  </DxcBadge>,
                  j.model || "—",
                  formatDateFa(j.createdAt),
                ]}
              />
            ))}
          </DxcDataTable>
        )}
      </DxcPanel>
    </div>
  );
}
