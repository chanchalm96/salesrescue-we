// Copied from the website: src/lib/wa-templates.ts. Keep the two copies the same.
/** WhatsApp message templates a shop sends from the leads list. Safe to import on the client. */

export type WaTemplate = { id: string; title: string; body: string };

export const WA_TEMPLATE_LIMIT = 8;
export const WA_TITLE_MAX = 40;
export const WA_BODY_MAX = 700;

export const WA_PLACEHOLDERS = [
  { key: "{name}", bn: "কাস্টমারের নাম", en: "Customer name" },
  { key: "{product}", bn: "পণ্য", en: "Product" },
  { key: "{price}", bn: "দাম", en: "Price" },
  { key: "{store}", bn: "দোকানের নাম", en: "Shop name" },
] as const;

export const DEFAULT_WA_TEMPLATES: WaTemplate[] = [
  {
    id: "recover",
    title: "অর্ডার শেষ করেননি",
    body: "আসসালামু আলাইকুম {name},\n{store} থেকে বলছি। আপনার {product} {price} অর্ডারটি শেষ হয়নি।\nঅর্ডারটি কনফার্ম করে দেব? এখানে রিপ্লাই দিলেই হবে।",
  },
  {
    id: "price",
    title: "দাম জেনে চুপ",
    body: "আসসালামু আলাইকুম {name},\n{store} থেকে বলছি। {product} নিয়ে কোনো প্রশ্ন থাকলে জানাবেন। সাইজ, রং বা ডেলিভারি নিয়ে যেকোনো কিছু জিজ্ঞেস করতে পারেন। চাইলে আজই পাঠিয়ে দিতে পারি।",
  },
  {
    id: "confirm",
    title: "অর্ডার কনফার্ম",
    body: "আসসালামু আলাইকুম {name},\n{store}-এ আপনার {product} {price} অর্ডারটি পেয়েছি। নাম, ঠিকানা আর ফোন নম্বর ঠিক আছে কিনা একবার জানাবেন? কনফার্ম হলেই পাঠিয়ে দেব।",
  },
  {
    id: "advance",
    title: "অগ্রিম ডেলিভারি চার্জ",
    body: "আসসালামু আলাইকুম {name},\n{store} থেকে বলছি। আপনার {product} অর্ডারটি পাঠাতে ডেলিভারি চার্জটা bKash বা Nagad-এ অগ্রিম দিতে হবে। পাঠানোর পর ট্রানজেকশন আইডিটা এখানে দিলেই অর্ডার কনফার্ম।",
  },
];

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\r\n/g, "\n").trim().slice(0, max) : "";
}

/** Reads stored templates; falls back to the defaults when nothing valid is stored. */
export function normalizeWaTemplates(value: unknown): WaTemplate[] {
  if (!Array.isArray(value)) return DEFAULT_WA_TEMPLATES;
  const seen = new Set<string>();
  const list: WaTemplate[] = [];
  for (const item of value.slice(0, WA_TEMPLATE_LIMIT)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const title = clean(record.title, WA_TITLE_MAX);
    const body = clean(record.body, WA_BODY_MAX);
    if (!title || !body) continue;
    let id = clean(record.id, 40).replace(/[^a-z0-9_-]/gi, "") || `t${list.length + 1}`;
    while (seen.has(id)) id = `${id}x`;
    seen.add(id);
    list.push({ id, title, body });
  }
  return list.length > 0 ? list : DEFAULT_WA_TEMPLATES;
}

export function renderWaTemplate(
  body: string,
  vars: { name?: string | null; product?: string | null; price?: number; store?: string | null },
): string {
  const price = vars.price && vars.price > 0 ? `(৳${vars.price.toLocaleString("en-IN")})` : "";
  return body
    .replaceAll("{name}", vars.name?.trim() || "")
    .replaceAll("{product}", vars.product?.trim() || "অর্ডার")
    .replaceAll("{price}", price)
    .replaceAll("{store}", vars.store?.trim() || "আমাদের স্টোর")
    .replace(/[ \t]+([,।!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +\n/g, "\n")
    .trim();
}
