import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer
} from "../../../../components/admin/control/primitives";
import {
  AdminDataTable,
  type DataTableColumn,
} from "../../../../components/admin/control/data-table";
import {
  fetchAiStudioJobs,
  formatDateFa,
  type AiStudioJobRow,
} from "../../../../lib/admin";

function tone(
  status: string,
): "ok" | "attention" | "critical" | "unknown" | "unavailable" {
  switch (status) {
    case "SUCCEEDED":
      return "ok";
    case "FAILED":
      return "critical";
    case "RUNNING":
    case "QUEUED":
    case "WAITING_APPROVAL":
      return "attention";
    case "CANCELLED":
      return "unavailable";
    default:
      return "unknown";
  }
}


const columns: DataTableColumn<AiStudioJobRow>[] = [
  {
    id: "type",
    header: "نوع",
    cell: (row) => (
      <div>
        <div>{row.type}</div>
        <div className="dxc-table__muted" dir="ltr">
          {row.id}
        </div>
      </div>
    ),
  },
  {
    id: "status",
    header: "وضعیت",
    cell: (row) => (
      <AdminStatusIndicator status={tone(row.status)} label={row.status} />
    ),
  },
  {
    id: "model",
    header: "مدل",
    cell: (row) => (
      <span dir="ltr">
        {row.provider}/{row.model ?? "—"}
      </span>
    ),
  },
  {
    id: "tokens",
    header: "توکن",
    cell: (row) => (
      <span dir="ltr">
        {row.promptTokens ?? 0}/{row.completionTokens ?? 0}
      </span>
    ),
  },
  {
    id: "cost",
    header: "هزینه (EST.)",
    cell: (row) => (
      <span dir="ltr">
        {row.estimatedCostUsd != null ? row.estimatedCostUsd.toFixed(4) : "—"}
      </span>
    ),
  },
  {
    id: "created",
    header: "ایجاد",
    cell: (row) => formatDateFa(row.createdAt),
  },
  {
    id: "error",
    header: "خطا",
    cell: (row) => row.errorMessage ?? "—",
  },
];

export default async function AiStudioHistoryPage() {
  await requireAdminPage("/admin/ai-studio/history");

  let items: AiStudioJobRow[] = [];
  let error: string | null = null;
  try {
    const data = await fetchAiStudioJobs();
    items = data?.items ?? [];
  } catch (e) {
    error = e instanceof Error ? e.message : "بارگذاری جاب‌ها ناموفق بود.";
  }

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="تاریخچه اجرا"
        description="جاب‌های AI Studio — قابل مشاهده، قابل توقف در فازهای بعدی تولید."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio">
            Command Center
          </Link>
        }
      />

      {error ? <AdminErrorState title="خطا" description={error} /> : null}

      <AdminSurface>
        {items.length === 0 && !error ? (
          <AdminEmptyState
            title="هنوز جابی ثبت نشده"
            description="پس از تست اتصال یا اجرای تحقیق/تولید، رکوردها اینجا می‌آیند."
          />
        ) : (
          <AdminDataTable columns={columns} rows={items} />
        )}
      </AdminSurface>
    </AdminPageContainer>
  );
}
