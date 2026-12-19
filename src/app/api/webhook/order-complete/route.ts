import { connection } from "next/server";
import { draftFromBody } from "@/lib/draft";
import { corsJson, HttpError, moneyField, textField, toErrorResponse } from "@/lib/http";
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
  try {
    const apiKey = queryKey || textField(body.apiKey, 160);
    if (!apiKey) throw new HttpError(401, "API কী সঠিক নয়।");
    const store = await findStoreByApiKey(apiKey);
    if (!store) throw new HttpError(401, "API কী সঠিক নয়।");

    if (woo) {
      const status = textField(body.status, 40);
      if (WOO_SKIP_STATUSES.has(status)) return corsJson({ ok: true, skipped: "status", status });
    }
    const fields = woo ? fromWooOrder(body) : body;
    let draft;
    try {
      draft = draftFromBody(fields, "webhook", "ordered");
    } catch (error) {
      // A WooCommerce order without a Bangladeshi phone is not an error for WooCommerce: answering
      // 4xx would make it switch the webhook off after a few deliveries.
      if (woo) return corsJson({ ok: true, skipped: "phone" });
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
