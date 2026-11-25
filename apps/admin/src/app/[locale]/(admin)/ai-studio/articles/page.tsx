import Link from "next/link";
import {
  DxcBadge,
  DxcButton,
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { fetchAdminArticles, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/articles");
  const data = await fetchAdminArticles({ page: 1, pageSize: 30 });
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="Article Studio"
        description="مقالات تولید/ویرایش‌شده — داده واقعی ژورنال."
        actions={
          <Link href="/journal/new">
            <DxcButton size="sm">مقاله جدید</DxcButton>
          </Link>
        }
      />
      <DxcPanel>
        {!data ? (
          <DxcErrorState title="بارگذاری مقالات ناموفق بود" />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="مقاله‌ای نیست" />
        ) : (
          <DxcDataTable headers={["عنوان", "وضعیت", "به‌روزرسانی"]}>
            {data.items.map((a) => (
              <DxcRow
                key={a.id}
                href={`/journal/${a.id}`}
                cells={[
                  a.title,
                  <DxcBadge key="s" variant="light" color="primary" size="sm">
                    {a.published ? "منتشر" : "پیش‌نویس"}
                  </DxcBadge>,
                  formatDateFa(a.updatedAt || a.createdAt),
                ]}
              />
            ))}
          </DxcDataTable>
        )}
      </DxcPanel>
    </div>
  );
}
