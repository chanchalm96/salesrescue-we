import "server-only";

import { findLead } from "@/lib/leads";
import { announceLeftOrder } from "@/lib/push";

/** How long after the buyer leaves the order page before the shop hears about it. */
const LEFT_DELAY_MS = 12_000;

const pending = new Set<string>();
const alerted = new Map<string, number>();

/**
 * The buyer closed or left the 1-page order link. If the order is still not finished a few
 * seconds later, send one "incomplete order" alert. Coming back and finishing in time sends
 * nothing; finishing later sends the normal "new order" alert, which replaces this one.
 */
export function scheduleLeftOrderAlert(storeId: string, leadId: string): void {
  const key = `${storeId}:${leadId}`;
  if (pending.has(key) || alerted.has(key)) return;
  pending.add(key);
  setTimeout(() => {
    void (async () => {
      try {
        const lead = await findLead(storeId, leadId);
        if (lead?.status === "incomplete" && (lead.source === "facebook" || lead.source === "landing")) {
          alerted.set(key, Date.now());
          announceLeftOrder(lead);
        }
      } catch {
        // best effort
      } finally {
        pending.delete(key);
        const dayAgo = Date.now() - 86_400_000;
        for (const [k, at] of alerted) if (at < dayAgo) alerted.delete(k);
      }
    })();
  }, LEFT_DELAY_MS);
}
