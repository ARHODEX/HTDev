"use client";

export type PublicUser = {
  id: string;
  username: string;
  email: string;
  phone: string | null;
  displayName: string;
  role: "STUDENT" | "OWNER" | "INSTRUCTOR";
  emailVerified: boolean;
  phoneVerified: boolean;
};

export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly details: {
    orderId?: string; code?: string; serverTime?: string; resendAvailableAt?: string; retryAfter?: number; requestId?: string;
  } = {}) { super(message); this.name = "ApiError"; }
}

async function parseError(res: Response): Promise<ApiError> {
  const data = await res.json().catch(() => ({}));
  const message = Array.isArray(data.message) ? data.message.join("، ")
    : typeof data.message === "string" ? data.message : "خطایی رخ داد. دوباره تلاش کنید.";
  return new ApiError(message, res.status, data);
}

export async function authFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    throw await parseError(res);
  }
  return (await res.json()) as T;
}
