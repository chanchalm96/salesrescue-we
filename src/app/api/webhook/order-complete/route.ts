import { connection } from "next/server";
import { draftFromBody } from "@/lib/draft";
import { corsJson, HttpError, moneyField, textField, toErrorResponse } from "@/lib/http";
import { saveCaptureLead } from "@/lib/capture";
import { markRecoveredByPhone } from "@/lib/leads";
import { findStoreByApiKey } from "@/lib/stores";

export function OPTIONS() {
  return corsJson({ ok: true });
}

/** WooCommerce order states that are not a real order yet (unpaid, failed, abandoned). */
const WOO_SKIP_STATUSES = new Set(["pending", "failed", "cancelled", "checkout-draft", "trash", "refunded"]);

type WooAddress = { phone?: unknown; first_name?: unknown; last_name?: unknown };

function isWooOrder(body: Record<string, unknown>): boolean {
  return typeof body.billing === "object" && body.billing !== null && ("id" in body || "number" in body);
}

/** Turns a WooCommerce "order created/updated" webhook body into our webhook fields. */
function fromWooOrder(body: Record<string, unknown>): Record<string, unknown> {
  const billing = (body.billing ?? {}) as WooAddress;
  const shipping = (body.shipping ?? {}) as WooAddress;
  const phone = textField(billing.phone, 40) || textField(shipping.phone, 40);
  const name = [textField(billing.first_name, 60), textField(billing.last_name, 60)].filter(Boolean).join(" ");
  return {
    phone,
    customerName: name || undefined,
    externalOrderId: textField(body.number ?? body.id, 80) || undefined,
    cartValue: body.total,
  };
}

type ShopifyAddress = { phone?: unknown; first_name?: unknown; last_name?: unknown; address1?: unknown; city?: unknown };

/** Shopify "Order creation" webhook body. */
function isShopifyOrder(body: Record<string, unknown>): boolean {
  return "order_number" in body && Array.isArray(body.line_items);
}

/** Shopify "Checkout creation/update" webhook body: a buyer who has not paid yet. */
function isShopifyCheckout(body: Record<string, unknown>): boolean {
  return !("order_number" in body) && Array.isArray(body.line_items) && ("abandoned_checkout_url" in body || "token" in body);
}

/** Turns a Shopify order or checkout into our webhook fields. */
function fromShopify(body: Record<string, unknown>): Record<string, unknown> {
  const shipping = (body.shipping_address ?? {}) as ShopifyAddress;
  const billing = (body.billing_address ?? {}) as ShopifyAddress;
  const customer = (body.customer ?? {}) as ShopifyAddress;
  const phone =
    textField(body.phone, 40) || textField(shipping.phone, 40) || textField(billing.phone, 40) || textField(customer.phone, 40);
  const person = shipping.first_name || shipping.last_name ? shipping : billing.first_name || billing.last_name ? billing : customer;
  const name = [textField(person.first_name, 60), textField(person.last_name, 60)].filter(Boolean).join(" ");
  const address = [textField(shipping.address1, 200), textField(shipping.city, 80)].filter(Boolean).join(", ");
  const items = (body.line_items as Array<{ title?: unknown; quantity?: unknown }>)
    .map((line) => `${textField(line?.title, 80)} × ${Number(line?.quantity) || 1}`)
    .join(", ");
  return {
    phone,
    customerName: name || undefined,
    address: address || undefined,
    district: textField(shipping.city, 80) || undefined,
    product: items.slice(0, 300) || undefined,
    externalOrderId: textField(body.order_number ?? body.name, 80) || undefined,
    cartValue: body.total_price,
  };
}

export async function POST(request: Request) {
  await connection();
  const raw = await request.text();
  const url = new URL(request.url);
  const queryKey = textField(url.searchParams.get("key"), 160);

  let body: Record<string, unknown> = {};
  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed as Record<string, unknown>;
    } catch {
      return toErrorResponse(new HttpError(400, "অনুরোধের ডেটা পড়া যায়নি।"), true);
    }
  } else if (trimmed && queryKey) {
    // WooCommerce checks a new webhook with a form-encoded ping ("webhook_id=12"). Answer it so
    // WooCommerce saves the webhook as working.
    return corsJson({ ok: true, ping: true });
  }

  const woo = isWooOrder(body);
  const shopifyOrder = !woo && isShopifyOrder(body);
  const shopifyCheckout = !woo && !shopifyOrder && isShopifyCheckout(body);
  // Shopify, like WooCommerce, turns a webhook off after repeated 4xx answers: skip quietly instead.
  const quiet = woo || shopifyOrder || shopifyCheckout;
  try {
    const apiKey = queryKey || textField(body.apiKey, 160);
    if (!apiKey) throw new HttpError(401, "API কী সঠিক নয়।");
    const store = await findStoreByApiKey(apiKey);
    if (!store) throw new HttpError(401, "API কী সঠিক নয়।");

    if (woo) {
      const status = textField(body.status, 40);
      if (WOO_SKIP_STATUSES.has(status)) return corsJson({ ok: true, skipped: "status", status });
    }
    if (shopifyOrder && body.cancelled_at) return corsJson({ ok: true, skipped: "status" });
    if (shopifyCheckout) {
      if (body.completed_at) return corsJson({ ok: true, skipped: "completed" });
      try {
        const saved = await saveCaptureLead(store, fromShopify(body), "shopify");
        return corsJson({ ok: true, leadId: saved.lead.id, status: saved.lead.status });
      } catch (error) {
        if (error instanceof HttpError && error.status === 400) return corsJson({ ok: true, skipped: "phone" });
        throw error;
      }
    }
    const fields = woo ? fromWooOrder(body) : shopifyOrder ? fromShopify(body) : body;
    let draft;
    try {
      draft = draftFromBody(fields, "webhook", "ordered");
    } catch (error) {
      // A WooCommerce order without a Bangladeshi phone is not an error for WooCommerce: answering
      // 4xx would make it switch the webhook off after a few deliveries.
      if (quiet) return corsJson({ ok: true, skipped: "phone" });
      throw error;
    }
    const cartValue = fields.cartValue == null && fields.amount == null ? null : moneyField(fields.cartValue ?? fields.amount);
    const result = await markRecoveredByPhone(store, {
      phoneRaw: draft.phoneRaw,
      phoneNormalized: draft.phoneNormalized,
      externalOrderId: draft.externalOrderId,
      cartValue,
    });
    return corsJson({ ok: true, ...result });
  } catch (error) {
    return toErrorResponse(error, true);
  }
}
