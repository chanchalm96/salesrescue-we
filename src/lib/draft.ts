import "server-only";

import { normalizeBdPhone } from "@/lib/phone";
import { boolField, HttpError, moneyField, optionalText, textField } from "@/lib/http";
import { readCartItems, type LeadDraft, type LeadStatus } from "@/lib/leads";
import { dhakaFromText } from "@/lib/message-parse";

export function draftFromBody(
  body: Record<string, unknown>,
  source: string,
  status: LeadStatus,
): LeadDraft {
  const phoneRaw = textField(body.phone, 40);
  const phone = normalizeBdPhone(phoneRaw);
  if (!phone.ok) {
    throw new HttpError(400, "১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন। বাংলা (০-৯) বা ইংরেজি অঙ্ক দুটোই চলবে।");
  }
  const trx = optionalText(body.advanceTrxId ?? body.trxId, 40);
  const cartItems = readCartItems(body.items);
  // With real cart lines, name the products instead of the page title the snippet would send.
  const itemsSummary = cartItems.length
    ? cartItems.map((item) => `${item.name || "#" + item.productId} × ${item.qty}`).join(", ").slice(0, 300)
    : null;
  return {
    source,
    customerName: optionalText(body.customerName ?? body.name, 120),
    phoneRaw,
    phoneNormalized: phone.phone,
    address: optionalText(body.address, 500),
    district: optionalText(body.district, 80),
    // Sent by the page when it knows; otherwise read it from the address, so a Nilphamari address isn't "inside Dhaka".
    isDhaka:
      body.isDhaka === undefined || body.isDhaka === null || body.isDhaka === ""
        ? dhakaFromText(optionalText(body.district, 80), optionalText(body.address, 500))
        : boolField(body.isDhaka, true),
    productSummary: itemsSummary ?? optionalText(body.productSummary ?? body.product, 300),
    cartValue: moneyField(body.cartValue ?? body.price ?? body.amount),
    status,
    advanceTrxId: trx,
    externalOrderId: optionalText(body.externalOrderId, 80),
    cartItems,
    shippingCost: moneyField(body.shipping),
  };
}

export function assertTrx(trx: string | null) {
  if (!trx || !/^[A-Za-z0-9]{4,40}$/.test(trx)) {
    throw new HttpError(422, "bKash/Nagad এর সঠিক TrxID দিন।");
  }
}
