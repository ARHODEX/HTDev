import { apiBaseUrl } from "./auth-constants";
import { getSessionToken } from "./session";
import type { PublicTicket, TicketStatus } from "./ticket-shared";

export type { PublicTicket, TicketStatus } from "./ticket-shared";
export {
  ticketStatusBadge,
  ticketStatusLabel,
} from "./ticket-shared";

async function authHeaders(): Promise<HeadersInit> {
  const token = await getSessionToken();
  if (!token) return {};
  return {
    Authorization: `Bearer ${token}`,
    "x-session-token": token,
  };
}

export async function fetchMyTickets(
  status?: TicketStatus,
): Promise<PublicTicket[] | null> {
  try {
    const qs = status ? `?status=${status}` : "";
    const res = await fetch(`${apiBaseUrl()}/tickets${qs}`, {
      headers: await authHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { items: PublicTicket[] };
    return Array.isArray(data.items) ? data.items : null;
  } catch {
    return null;
  }
}

export async function fetchTicket(id: string): Promise<PublicTicket | null> {
  try {
    const res = await fetch(`${apiBaseUrl()}/tickets/${id}`, {
      headers: await authHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as PublicTicket;
  } catch {
    return null;
  }
}

export type AdminTicketListItem = PublicTicket & {
  messageCount?: number;
};

export type AdminTicketListResponse = {
  items: AdminTicketListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  counts: {
    open: number;
    inProgress: number;
    waitingForUser: number;
    inbox: number;
  };
};

export async function fetchAdminTickets(opts?: {
  status?: TicketStatus;
  q?: string;
  page?: number;
  pageSize?: number;
}): Promise<AdminTicketListResponse | null> {
  try {
    const params = new URLSearchParams();
    if (opts?.status) params.set("status", opts.status);
    if (opts?.q) params.set("q", opts.q);
    if (opts?.page) params.set("page", String(opts.page));
    if (opts?.pageSize) params.set("pageSize", String(opts.pageSize));
    const qs = params.toString() ? `?${params}` : "";
    const res = await fetch(`${apiBaseUrl()}/tickets/admin${qs}`, {
      headers: await authHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as AdminTicketListResponse & {
      items: AdminTicketListItem[];
    };
    // Backward-compatible shape if an older API omits pagination meta.
    return {
      items: data.items ?? [],
      page: data.page ?? 1,
      pageSize: data.pageSize ?? (data.items?.length ?? 0),
      total: data.total ?? (data.items?.length ?? 0),
      totalPages: data.totalPages ?? 1,
      counts: data.counts ?? {
        open: 0,
        inProgress: 0,
        waitingForUser: 0,
        inbox: data.items?.length ?? 0,
      },
    };
  } catch {
    return null;
  }
}

export async function fetchAdminTicket(
  id: string,
): Promise<PublicTicket | null> {
  try {
    const res = await fetch(
      `${apiBaseUrl()}/tickets/admin/${encodeURIComponent(id)}`,
      {
        headers: await authHeaders(),
        cache: "no-store",
      },
    );
    if (!res.ok) return null;
    return (await res.json()) as PublicTicket;
  } catch {
    return null;
  }
}
