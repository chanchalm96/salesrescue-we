import * as SecureStore from "expo-secure-store";
import { api } from "@/lib/api";

/** What the bell's page lists: orders that came in since a time. */
export type InboxLead = { id: string; customerName: string; phone: string; status: string; productSummary: string; cartValue: number; source: string; createdAt?: string };

/** A parcel that was delivered, came back, or ran into trouble. */
export type ParcelNews = { id: string; customerName: string; phone: string; courierStatus: string; courierProvider: string; cod: number; at: string };

const SEEN_KEY = "sr-inbox-seen";
const WEEK_MS = 7 * 24 * 3600 * 1000;

/** When the owner last opened the bell's page; the first time, "now" (so no old orders count as new). */
export async function lastSeen(): Promise<string> {
  const saved = await SecureStore.getItemAsync(SEEN_KEY).catch(() => null);
  if (saved && !Number.isNaN(Date.parse(saved))) return saved;
  const now = new Date().toISOString();
  await SecureStore.setItemAsync(SEEN_KEY, now).catch(() => undefined);
  return now;
}

export async function markSeen(at: string): Promise<void> {
  await SecureStore.setItemAsync(SEEN_KEY, at).catch(() => undefined);
}

/**
 * For the red dot: new orders plus parcels that came back or ran into trouble since the bell's
 * page was last opened (deliveries are good news and don't count, so a busy day stays readable).
 */
export async function unseenCount(): Promise<number> {
  try {
    const since = await lastSeen();
    const data = await api<{ total: number; parcelAlerts?: number }>(`/api/dashboard/live?since=${encodeURIComponent(since)}&limit=1&parcels=1`);
    return (data.total || 0) + (data.parcelAlerts || 0);
  } catch {
    return 0;
  }
}

/** The last week's new orders and parcel news, newest first (up to 30 each), with the server's clock. */
export async function recentLeads(): Promise<{ now: string; leads: InboxLead[]; total: number; parcels?: ParcelNews[] }> {
  const since = new Date(Date.now() - WEEK_MS).toISOString();
  return api(`/api/dashboard/live?since=${encodeURIComponent(since)}&limit=30&parcels=1`);
}
