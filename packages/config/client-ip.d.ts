export function trustedClientIp(headers: Record<string, string | string[] | undefined>, fallback?: string): string;
export function forwardClientIdentity(headers: Headers): Record<string, string>;
export function correlationHeaders(id: string): Record<string,string>;
export function trustedCorrelation(headers: Record<string, unknown>): string | undefined;
