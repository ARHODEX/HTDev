import { apiBaseUrl } from "./auth-constants";
import { getSessionToken } from "./session";
import type {
  SpotPlayerAccessResponse,
  SpotPlayerConfig,
} from "./spotplayer-shared";

export type {
  PublicSpotLicense,
  SpotPlayerAccessResponse,
  SpotPlayerConfig,
  SpotPlayerLicenseStatus,
} from "./spotplayer-shared";
export { licenseStatusLabel, platformLabel } from "./spotplayer-shared";

async function authHeaders(): Promise<HeadersInit> {
  const token = await getSessionToken();
  if (!token) return {};
  return {
    Authorization: `Bearer ${token}`,
    "x-session-token": token,
  };
}

export async function fetchMySpotAccess(): Promise<SpotPlayerAccessResponse | null> {
  try {
    const res = await fetch(`${apiBaseUrl()}/spotplayer/access`, {
      headers: await authHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as SpotPlayerAccessResponse;
  } catch {
    return null;
  }
}

export async function fetchSpotAdminConfig(): Promise<SpotPlayerConfig | null> {
  try {
    const res = await fetch(`${apiBaseUrl()}/spotplayer/admin/config`, {
      headers: await authHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as SpotPlayerConfig;
  } catch {
    return null;
  }
}

export async function fetchSpotDiagnostics(): Promise<{
  config: SpotPlayerConfig;
  counts: Record<string, number>;
  notes: string[];
  reconciliation: { externalRevocation: "UNCONFIRMED"; total: number; truncated: boolean; legacyFreeMappings: number; refundedLicenses: { id: string; orderId: string | null; courseId: string; status: string; spotPlayerLicenseId: string | null }[] };
} | null> {
  try {
    const res = await fetch(`${apiBaseUrl()}/spotplayer/admin/diagnostics`, {
      headers: await authHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      config: SpotPlayerConfig;
      counts: Record<string, number>;
      notes: string[];
  reconciliation: { externalRevocation: "UNCONFIRMED"; total: number; truncated: boolean; legacyFreeMappings: number; refundedLicenses: { id: string; orderId: string | null; courseId: string; status: string; spotPlayerLicenseId: string | null }[] };
    };
  } catch {
    return null;
  }
}

export async function fetchSpotMappings(): Promise<
  {
    id: string;
    courseId: string;
    spotPlayerCourseId: string;
    enabled: boolean;
    course: { id: string; slug: string; title: string; offerKind: string };
  }[]
> {
  try {
    const res = await fetch(`${apiBaseUrl()}/spotplayer/admin/mappings`, {
      headers: await authHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { items: never[] };
    return data.items ?? [];
  } catch {
    return [];
  }
}

export type AdminSpotLicense = {
  id: string;
  status: string;
  course?: { id?: string; title?: string; slug?: string };
  user?: { id?: string; username?: string; displayName?: string };
  orderId?: string | null;
  lastError?: string | null;
  lastAttemptAt?: string | null;
  localRevokedAt?: string | null;
  providerReconcileStatus?: string;
  providerReconcileNote?: string | null;
  attemptCount?: number;
  licenseKeyMasked?: string | null;
  updatedAt?: string;
};

export async function fetchAdminLicenses(params?: {
  q?: string;
  status?: string;
  page?: number;
  pageSize?: number;
  reconcileStatus?: string;
}): Promise<{
  items: AdminSpotLicense[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
} | null> {
  try {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.status) qs.set("status", params.status);
    if (params?.page) qs.set("page", String(params.page));
    if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
    if (params?.reconcileStatus) {
      qs.set("reconcileStatus", params.reconcileStatus);
    }
    const suffix = qs.toString();
    const res = await fetch(
      `${apiBaseUrl()}/spotplayer/admin/licenses${suffix ? `?${suffix}` : ""}`,
      {
        headers: await authHeaders(),
        cache: "no-store",
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      items?: AdminSpotLicense[];
      page?: number;
      pageSize?: number;
      total?: number;
      totalPages?: number;
    };
    const items = data.items ?? [];
    return {
      items,
      page: data.page ?? 1,
      pageSize: data.pageSize ?? (items.length || 30),
      total: data.total ?? items.length,
      totalPages: data.totalPages ?? 1,
    };
  } catch {
    return null;
  }
}
