import { currentLocale } from "./prefs";
import { errorEn } from "./shared/error-en";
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
    const message =
      typeof data.error === "string"
        ? data.error
        : response.status === 429
          ? "অল্প সময়ে অনেকবার চেষ্টা হয়েছে। এক মিনিট পর আবার চেষ্টা করুন।"
          : response.status >= 500
            ? "সার্ভার এই মুহূর্তে ব্যস্ত বা আপডেট হচ্ছে। এক মিনিট পর আবার চেষ্টা করুন।"
            : "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।";
    throw new ApiError(response.status, message);
  }
  return data as T;
}

/** A Bangla message the server stored (e.g. a courier error on a lead), in English when the owner chose English. */
export function serverText(message: string): string {
  return errorText(new Error(message));
}

/** The error to show, in English when the owner chose English (server messages are Bangla). */
export function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : "কিছু একটা সমস্যা হয়েছে।";
  if (currentLocale() !== "en") return message;
  const known = errorEn[message] ?? FALLBACK_EN[message];
  if (known) return known;
  const notFound = /^এই আইডির পার্সেল আপনার (\S+) অ্যাকাউন্টে পাওয়া যায়নি।/.exec(message);
  if (notFound) return `No parcel with this ID on your ${notFound[1]} account. Check the ID, and that the parcel was booked from this account.`;
  const onSite = /^এই অর্ডারটা আগে থেকেই আপনার ওয়েবসাইটে আছে \(#([^)]+)\)/.exec(message);
  if (onSite) return `This order is already on your website (#${onSite[1]}), no need to make it again.`;
  return message;
}

const FALLBACK_EN: Record<string, string> = {
  "ইন্টারনেট সংযোগ নেই। আবার চেষ্টা করুন।": "No internet connection. Please try again.",
  "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।": "Something went wrong. Please try again.",
  "কিছু একটা সমস্যা হয়েছে।": "Something went wrong.",
  "অল্প সময়ে অনেকবার চেষ্টা হয়েছে। এক মিনিট পর আবার চেষ্টা করুন।": "Too many tries in a short time. Please try again in a minute.",
  "সার্ভার এই মুহূর্তে ব্যস্ত বা আপডেট হচ্ছে। এক মিনিট পর আবার চেষ্টা করুন।": "The server is busy or updating right now. Please try again in a minute.",
};
