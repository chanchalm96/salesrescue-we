/**
 * What a WooCommerce order status (as the plugin reports it, e.g. "processing", "shipped",
 * "wc-in-courier") says about the parcel. Shared by the server (SQL) and the panel (badges).
 *
 * Shops often book the parcel from WooCommerce itself (a Steadfast/Pathao/RedX plugin, or by hand)
 * and then move the order to a status such as "shipped", "in-courier" or "completed". Such a lead
 * must not be offered for courier booking again.
 */

/** Woo order statuses that mean it won't ship. */
export const WOO_CANCELLED_STATUSES = ["cancelled", "refunded", "failed", "trash"] as const;

/** Words in a status slug that mean the parcel has already gone to a courier (or is done). */
const SENT_PATTERN =
  "ship|courier|dispatch|deliver|transit|on-the-way|out-for|handover|handed|picked|steadfast|pathao|redx|paperfly|ecourier|e-courier|sundarban|return|complete";
/** Words that mean it has not gone yet, even if a "sent" word appears ("ready-to-ship"). */
const NOT_YET_PATTERN = "ready|to-ship|await|pending|packag|not-ship|unship";

const sentRe = new RegExp(SENT_PATTERN, "i");
const notYetRe = new RegExp(NOT_YET_PATTERN, "i");

/** True when the shop's own site shows the order as already sent to a courier (or completed). */
export function wooStatusSent(status: string | null | undefined): boolean {
  const value = (status ?? "").trim();
  if (!value) return false;
  return sentRe.test(value) && !notYetRe.test(value);
}

/** SQL condition: the lead's Woo order is NOT already with a courier. Uses the column `external_status`. */
export const NOT_WOO_SENT_SQL = `NOT (COALESCE(external_status, '') ~* '${SENT_PATTERN}' AND COALESCE(external_status, '') !~* '${NOT_YET_PATTERN}')`;
