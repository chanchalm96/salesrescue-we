import "server-only";

import { storeIsServed } from "@/lib/billing";
import { HttpError, textField } from "@/lib/http";
import { findStoreByApiKey, type StoreRecord } from "@/lib/stores";

/** The shop behind a Chrome extension request; the extension sends the shop's API key in a header. */
export async function requireExtensionStore(request: Request): Promise<StoreRecord> {
  const key = textField(request.headers.get("x-salesrescue-key"), 160);
  const store = key ? await findStoreByApiKey(key) : null;
  if (!store) throw new HttpError(401, "API কী সঠিক নয়। প্যানেলের সেটিংস থেকে কী কপি করে বসান।");
  if (!storeIsServed(store)) throw new HttpError(402, "প্যাকেজের মেয়াদ শেষ। প্যানেল থেকে রিনিউ করুন।");
  return store;
}

/** Lets the extension's pages on facebook.com call us; the key, not the origin, is the real check. */
export function extensionCors(request: Request): Record<string, string> {
  const origin = request.headers.get("origin") ?? "";
  if (!/^chrome-extension:\/\/[a-p]{32}$/.test(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, x-salesrescue-key",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function withCors(response: Response, cors: Record<string, string>): Response {
  for (const [k, v] of Object.entries(cors)) response.headers.set(k, v);
  return response;
}
