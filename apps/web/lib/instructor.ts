import { apiBaseUrl } from "./auth-constants";
import { getSessionToken } from "./session";

async function instructorFetch<T>(path: string): Promise<T | null> {
  const token = await getSessionToken();
  if (!token) return null;
  try {
    const res = await fetch(`${apiBaseUrl()}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchInstructorOverview() {
  return instructorFetch<{
    profile: { publicName: string; commissionBps: number; status: string };
    wallet: {
      availableToman: string | number;
      pendingToman: string | number;
      reservedToman: string | number;
      withdrawnToman: string | number;
      lifetimeEarnedToman: string | number;
    };
    courseCount: number;
    pendingLessons: number;
    openTickets: number;
    recentLedger: Array<{
      id: string;
      entryType: string;
      amountToman: string | number;
      createdAt: string;
    }>;
  }>("/instructor/me/overview");
}

export async function fetchInstructorCourses() {
  return instructorFetch<{
    items: Array<{
      id: string;
      isPrimary: boolean;
      course: {
        id: string;
        slug: string;
        title: string;
        coverAsset: string | null;
        publicationStatus: string;
        offerKind: string;
        lessonCount: number;
        _count: { enrollments: number; tickets: number; orders: number };
      };
    }>;
  }>("/instructor/me/courses");
}

export async function fetchInstructorWallet() {
  return instructorFetch<{
    wallet: {
      availableToman: string | number;
      pendingToman: string | number;
      reservedToman: string | number;
      withdrawnToman: string | number;
      lifetimeEarnedToman: string | number;
    };
    ledger: Array<{
      id: string;
      entryType: string;
      amountToman: string | number;
      instructorCommissionBps: number | null;
      orderId: string | null;
      createdAt: string;
      note: string | null;
    }>;
    settings: {
      minWithdrawalToman: string | number;
      settlementDays: number;
    };
  }>("/instructor/me/wallet");
}

export function fetchInstructorCurriculum(id: string) {
  return instructorFetch<{
    id: string;
    title: string;
    draftEditor: Array<{id: string; title: string; canEdit: boolean}>;
  }>("/instructor/me/courses/" + encodeURIComponent(id));
}
