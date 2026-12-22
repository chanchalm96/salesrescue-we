/**
 * Talks to the same API as the web panel. The session cookie that /api/auth/login sets is kept
 * by Android's cookie store, which the in-app web panel shares, so one login covers both.
 */
export const SITE = "https://salesrescue.com";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export async function api<T = Record<string, unknown>>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(SITE + path, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
        "X-SR-Client": "app",
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, "ইন্টারনেট সংযোগ নেই। আবার চেষ্টা করুন।");
  }
  let data: Record<string, unknown> = {};
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON answer (e.g. a proxy error page).
  }
  if (!response.ok || data.ok === false) {
    if (response.status === 401 && !path.startsWith("/api/auth/")) onUnauthorized?.();
    const message = typeof data.error === "string" ? data.error : "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।";
    throw new ApiError(response.status, message);
  }
  return data as T;
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "কিছু একটা সমস্যা হয়েছে।";
}
