import "server-only";

import { BLOCKED_CUSTOMER_MESSAGE, buyerRiskView, customerRiskView } from "@/lib/customer-risk";
import { assertTrx, draftFromBody } from "@/lib/draft";
import { getSql } from "@/lib/db";
import { HttpError, textField } from "@/lib/http";
import { DESIGN_IDS, type LandingContent, qtyDiscount } from "@/lib/landing/content";
import { linkedStock, recordOrder, type LandingPage } from "@/lib/landing/pages";
import { findIncompleteLead, upsertLead, type CartItem } from "@/lib/leads";
import { markLeadOtpVerified, otpApplies, recentlyVerified, sendOrderOtp, verifyOrderOtp } from "@/lib/order-otp";
import { evaluateOrderRisk } from "@/lib/risk-engine";
import type { StoreRecord } from "@/lib/stores";
import { requestWooOrder, wooOrderBlocker } from "@/lib/woo-orders";
import { buyerOnVpn, markLeadFromVpn, smsReady } from "@/lib/vpn-check";
import { buyerIpHash } from "@/lib/buyer-ip";
import { saveAdInfo, type AdInfo } from "@/lib/ad-info";
import { after } from "next/server";

type Line = { id: string; name: string; option: string; qty: number; price: number };

export type Basket = { lines: Line[]; subtotal: number; discount: number; delivery: number; total: number; summary: string; cartItems: CartItem[] };

/** WooCommerce lines for the basket, only when every product on it came from the shop's site. */
function siteItems(content: LandingContent, lines: Line[]): CartItem[] {
  const items: CartItem[] = [];
  for (const line of lines) {
    const product = content.products.find((p) => p.id === line.id);
    if (!product || !product.siteSource || !product.siteProductId) return [];
    const variation = line.option ? product.siteVariants[line.option] : "";
    // A variable product needs the exact variation; without one WooCommerce can't take the order.
    if (Object.keys(product.siteVariants).length && !variation) return [];
    items.push({
      productId: Number(product.siteProductId),
      variationId: variation ? Number(variation) : 0,
      qty: line.qty,
      name: `${line.name}${line.option ? ` (${line.option})` : ""}`.slice(0, 160),
      price: line.price,
    });
  }
  return items;
}

/** Prices always come from the page itself, never from what the browser sends. */
export async function priceBasket(store: StoreRecord, content: LandingContent, body: Record<string, unknown>): Promise<Basket> {
  const wanted = Array.isArray(body.items) ? body.items.slice(0, 12) : [];
  const stock = await linkedStock(store.id, content);
  const lines: Line[] = [];
  for (const raw of wanted) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const product = content.products.find((p) => p.id === row.id);
    if (!product || product.price <= 0) continue;
    const qty = Math.min(20, Math.max(1, Math.round(Number(row.qty) || 1)));
    const option = typeof row.option === "string" && product.options.includes(row.option) ? row.option : "";
    if (product.options.length && !option) throw new HttpError(400, `${product.name}: সাইজ/রং বেছে নিন।`);
    if (stock[product.id] !== undefined && stock[product.id] < qty) {
      throw new HttpError(409, stock[product.id] > 0 ? `${product.name}: মাত্র ${stock[product.id]}টা আছে।` : `${product.name} এখন স্টকে নেই।`);
    }
    lines.push({ id: product.id, name: product.name, option, qty, price: product.price });
    if (content.pick === "one") break;
  }
  if (!lines.length) throw new HttpError(400, "একটা পণ্য বেছে নিন।");
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const discount = qtyDiscount(content, lines.reduce((n, l) => n + l.qty, 0), subtotal);
  const inside = body.area !== "outside";
  const free = content.freeDeliveryFrom > 0 && subtotal - discount >= content.freeDeliveryFrom;
  const delivery = free ? 0 : inside ? content.deliveryInside : content.deliveryOutside;
  const summary = lines
    .map((l) => `${l.name}${l.option ? ` (${l.option})` : ""} × ${l.qty}`)
    .join(", ")
    .concat(discount ? ` (ছাড় ৳${discount})` : "")
    .slice(0, 300);
  return { lines, subtotal, discount, delivery, total: subtotal - discount + delivery, summary, cartItems: siteItems(content, lines) };
}

function draftFor(body: Record<string, unknown>, basket: Basket, status: "incomplete" | "ordered") {
  return draftFromBody(
    {
      ...body,
      isDhaka: body.area !== "outside",
      productSummary: basket.summary,
      cartValue: basket.total,
      shipping: basket.delivery,
      items: undefined,
    },
    "landing",
    status,
  );
}

async function tagLead(leadId: string, pageId: string, design: string, note: string) {
  await getSql().query(
    `UPDATE leads SET landing_page_id = $2, landing_design = $3,
            call_note = CASE WHEN $4 <> '' AND (call_note IS NULL OR call_note = '') THEN $4 ELSE call_note END
      WHERE id = $1`,
    [leadId, pageId, design, note ? `ক্রেতার নোট: ${note}` : ""],
  );
}

function pickDesign(page: LandingPage, body: Record<string, unknown>): string {
  const d = typeof body.design === "string" ? body.design : "";
  return DESIGN_IDS.has(d) && (d === page.design || d === page.designB) ? d : page.design;
}

/** The buyer typed a phone number: save it as an unfinished order (for recovery SMS) and say what COD rule applies. */
export async function checkLandingBuyer(store: StoreRecord, page: LandingPage, body: Record<string, unknown>) {
  let basket: Basket;
  try {
    basket = await priceBasket(store, page.content, body);
  } catch {
    const first = page.content.products[0];
    basket = await priceBasket(store, page.content, { ...body, items: first ? [{ id: first.id, qty: 1, option: first.options[0] }] : [] });
  }
  const saved = await upsertLead(store, draftFor(body, basket, "incomplete"));
  await tagLead(saved.lead.id, page.id, pickDesign(page, body), "");
  const view = buyerRiskView(customerRiskView(store, saved.risk));
  return { status: view.ok ? 200 : 403, body: { ...view, leadId: saved.lead.id } };
}

export async function placeLandingOrder(store: StoreRecord, page: LandingPage, body: Record<string, unknown>, opts: { ip?: string; ad?: AdInfo } = {}) {
  const basket = await priceBasket(store, page.content, body);
  const draft = draftFor(body, basket, "ordered");
  if (basket.cartItems.length) draft.cartItems = basket.cartItems;
  if (!draft.customerName) throw new HttpError(400, "আপনার নাম দিন।");
  if (!draft.address) throw new HttpError(400, "পুরো ঠিকানা দিন।");
  const design = pickDesign(page, body);
  const note = textField(body.note, 300);

  const existing = await findIncompleteLead(store.id, draft.phoneNormalized);
  const ipHash = buyerIpHash(opts.ip);
  const risk = await evaluateOrderRisk({
    store,
    phoneNormalized: draft.phoneNormalized,
    isDhaka: draft.isDhaka,
    excludeLeadId: existing?.id,
    orderTotal: draft.cartValue,
    ipHash,
  });
  const savedWith = async (status: typeof draft.status, trx: string | null) => {
    const saved = await upsertLead(store, { ...draft, status, advanceTrxId: trx }, { existingId: existing?.id, risk, ipHash });
    await tagLead(saved.lead.id, page.id, design, note);
    return saved;
  };
  if (risk.codDecision === "blocked") {
    const saved = await savedWith("blocked", null);
    return { status: 403, body: { ok: false, code: "blocked", message: BLOCKED_CUSTOMER_MESSAGE, leadId: saved.lead.id } };
  }
  if (risk.codDecision === "partial_cod" && (store.bkashNumber || store.nagadNumber)) {
    const trx = textField(body.advanceTrxId ?? body.trxId, 40);
    if (!trx) {
      await savedWith("incomplete", null);
      return { status: 422, body: { ...buyerRiskView(customerRiskView(store, risk)), code: "advance_required" } };
    }
    assertTrx(trx);
    draft.advanceTrxId = trx;
  }
  let otpVerified = false;
  // A buyer behind a VPN or proxy (when the shop checks for it) confirms the number with a code too.
  const vpn = await buyerOnVpn(store, opts.ip);
  if (!draft.advanceTrxId && draft.phoneNormalized && (otpApplies(store, risk) || (vpn && smsReady(store)))) {
    if (await recentlyVerified(store.id, draft.phoneNormalized)) {
      otpVerified = true;
    } else {
      const otpCode = textField(body.otpCode, 12);
      if (!otpCode) {
        const { sent } = await sendOrderOtp(store, draft.phoneNormalized);
        return {
          status: 422,
          body: {
            ok: false,
            code: "otp_required",
            sent,
            message: sent
              ? "আপনার নম্বরে একটি ৬ সংখ্যার কোড পাঠানো হয়েছে। কোডটি দিয়ে অর্ডার নিশ্চিত করুন।"
              : "কোড একটু আগেই পাঠানো হয়েছে। SMS দেখে কোডটি দিন।",
          },
        };
      }
      await verifyOrderOtp(store.id, draft.phoneNormalized, otpCode);
      otpVerified = true;
    }
  }
  const saved = await savedWith(draft.status, draft.advanceTrxId);
  if (otpVerified) await markLeadOtpVerified(store.id, saved.lead.id).catch(() => undefined);
  if (vpn) await markLeadFromVpn(store.id, saved.lead.id).catch(() => undefined);
  if (opts.ad) await saveAdInfo(store.id, saved.lead.id, opts.ad).catch(() => undefined);
  await recordOrder(page.id, design, basket.total).catch(() => undefined);
  // "Send orders to WooCommerce right away" is on for this page: do it after answering the buyer.
  if (page.content.sendToSite && basket.cartItems.length && saved.lead.status === "ordered" && !wooOrderBlocker(store, saved.lead)) {
    const leadId = saved.lead.id;
    after(() => requestWooOrder(store, leadId).then(() => undefined, () => undefined));
  }
  return {
    status: 200,
    body: {
      ...buyerRiskView(customerRiskView(store, saved.risk)),
      ok: true,
      leadId: saved.lead.id,
      total: basket.total,
      message: "অর্ডার হয়েছে। শীঘ্রই আমরা ফোন করে কনফার্ম করব।",
    },
  };
}
