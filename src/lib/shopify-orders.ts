import "server-only";

import { HttpError } from "@/lib/http";
import { accessToken, graphql, loadCreds } from "@/lib/shopify-stock";
import type { WooJob } from "@/lib/woo-orders";

/**
 * Shopify side of landing pages: product search (needs read_products, which stock sync already
 * asks for) and turning an order into a real Shopify order (needs write_orders as well).
 * Not yet tried on a real Shopify store.
 */

export type ShopifyProduct = {
  id: string;
  name: string;
  price: number;
  oldPrice: number;
  imageUrl: string;
  options: { label: string; variantId: string }[];
  inStock: boolean;
};

type ProductNode = {
  id: string;
  title: string;
  featuredMedia: { preview: { image: { url: string } | null } | null } | null;
  variants: { nodes: { id: string; title: string; price: string; compareAtPrice: string | null; availableForSale: boolean }[] };
};

const PRODUCT_FIELDS = `id title featuredMedia { preview { image { url(transform: { maxWidth: 800 }) } } }
  variants(first: 20) { nodes { id title price compareAtPrice availableForSale } }`;

/** "gid://shopify/ProductVariant/123" → "123". */
function numericId(gid: string): string {
  return /(\d+)$/.exec(gid)?.[1] ?? "";
}

async function connect(storeId: string) {
  const conn = await loadCreds(storeId);
  if (!conn) throw new HttpError(400, "Shopify যুক্ত নেই। স্টক ট্যাব থেকে Shopify যুক্ত করুন।");
  return { domain: conn.domain, token: await accessToken(conn.domain, conn.creds) };
}

function toProduct(node: ProductNode): ShopifyProduct | null {
  const id = numericId(node.id);
  if (!id || !node.title) return null;
  const variants = node.variants?.nodes ?? [];
  const prices = variants.map((v) => Math.round(Number(v.price) || 0)).filter((n) => n > 0);
  const price = prices.length ? Math.min(...prices) : 0;
  const compare = Math.max(0, ...variants.map((v) => Math.round(Number(v.compareAtPrice) || 0)));
  const single = variants.length === 1 && (variants[0].title === "Default Title" || !variants[0].title);
  const options = single
    ? []
    : variants
        .map((v) => ({ label: v.title.slice(0, 40), variantId: numericId(v.id) }))
        .filter((o, i, all) => o.label && o.variantId && all.findIndex((x) => x.label === o.label) === i);
  return {
    id: single ? numericId(variants[0].id) : id,
    name: node.title.slice(0, 120),
    price,
    oldPrice: compare > price ? compare : 0,
    imageUrl: node.featuredMedia?.preview?.image?.url ?? "",
    options,
    inStock: variants.some((v) => v.availableForSale),
  };
}

export async function searchShopifyProducts(storeId: string, q: string): Promise<ShopifyProduct[]> {
  const { domain, token } = await connect(storeId);
  const words = q.replace(/["\\:()*]/g, " ").trim().slice(0, 60);
  const query = `status:active${words ? ` AND title:*${words}*` : ""}`;
  const answer = await graphql<{ products: { nodes: ProductNode[] } }>(
    domain,
    token,
    `query($q: String) { products(first: 24, query: $q, sortKey: UPDATED_AT, reverse: true) { nodes { ${PRODUCT_FIELDS} } } }`,
    { q: query },
  );
  if (!answer.data) throw new HttpError(502, answer.errors || "Shopify থেকে পণ্যের তালিকা আনা গেল না।");
  return answer.data.products.nodes.map(toProduct).filter((p): p is ShopifyProduct => p !== null);
}

/** One product by its product ID, or by its only variant's ID (simple products are saved by variant). */
export async function getShopifyProduct(storeId: string, id: string): Promise<ShopifyProduct | null> {
  const { domain, token } = await connect(storeId);
  const answer = await graphql<{ product: ProductNode | null; productVariant: { product: ProductNode } | null }>(
    domain,
    token,
    `query($p: ID!, $v: ID!) { product(id: $p) { ${PRODUCT_FIELDS} } productVariant(id: $v) { product { ${PRODUCT_FIELDS} } } }`,
    { p: `gid://shopify/Product/${id}`, v: `gid://shopify/ProductVariant/${id}` },
  );
  const node = answer.data?.product ?? answer.data?.productVariant?.product ?? null;
  return node ? toProduct(node) : null;
}

/** Shopify wants phone numbers as +8801XXXXXXXXX. */
function e164(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (/^01\d{9}$/.test(digits)) return `+88${digits}`;
  if (/^8801\d{9}$/.test(digits)) return `+${digits}`;
  return null;
}

/**
 * Makes the order in Shopify as an unpaid (cash on delivery) order and takes the items out of
 * stock. Product lines are saved by variant ID: simple products by their only variant, products
 * with sizes by the variant picked.
 */
export async function createShopifyOrder(storeId: string, job: WooJob): Promise<{ orderId: string; orderNumber: string }> {
  const { domain, token } = await connect(storeId);
  const shop = await graphql<{ shop: { currencyCode: string } }>(domain, token, `{ shop { currencyCode } }`);
  const currencyCode = shop.data?.shop.currencyCode ?? "BDT";
  const money = (amount: number) => ({ shopMoney: { amount: amount.toFixed(2), currencyCode } });
  const [first, ...rest] = (job.name ?? "").trim().split(/\s+/);
  const phone = e164(job.phone);
  const noteParts = ["SalesRescue ল্যান্ডিং পেজ থেকে আসা অর্ডার (ক্যাশ অন ডেলিভারি)।"];
  if (job.advancePaid > 0) noteParts.push(`অগ্রিম নেওয়া ৳${job.advancePaid}${job.advanceTrxId ? ` (TrxID ${job.advanceTrxId})` : ""}, কুরিয়ারে আদায় ৳${Math.max(0, job.total - job.advancePaid)}।`);
  if (job.note) noteParts.push(job.note);
  const order = {
    currency: currencyCode,
    lineItems: job.items.map((item) => ({
      variantId: `gid://shopify/ProductVariant/${item.variationId || item.productId}`,
      quantity: item.qty,
      ...(job.itemPrices && item.price > 0 ? { priceSet: money(item.price) } : {}),
    })),
    shippingLines: job.shipping > 0 ? [{ title: "ডেলিভারি চার্জ", priceSet: money(job.shipping) }] : [],
    shippingAddress: {
      firstName: first || "Customer",
      lastName: rest.join(" ") || "-",
      address1: (job.address ?? "").slice(0, 250) || "-",
      city: job.district || (job.isDhaka ? "Dhaka" : "-"),
      countryCode: "BD",
      ...(phone ? { phone } : {}),
    },
    ...(phone ? { phone } : {}),
    note: noteParts.join(" ").slice(0, 1000),
    tags: ["SalesRescue"],
    financialStatus: "PENDING",
  };
  const answer = await graphql<{ orderCreate: { order: { id: string; name: string } | null; userErrors: { message: string }[] } }>(
    domain,
    token,
    `mutation($order: OrderCreateOrderInput!, $options: OrderCreateOptionsInput) {
       orderCreate(order: $order, options: $options) { order { id name } userErrors { message } } }`,
    { order, options: { inventoryBehaviour: "DECREMENT_OBEYING_POLICY", sendReceipt: false, sendFulfillmentReceipt: false } },
  );
  const created = answer.data?.orderCreate?.order;
  if (created) return { orderId: numericId(created.id), orderNumber: created.name.replace(/^#/, "") };
  const errors = answer.data?.orderCreate?.userErrors?.map((e) => e.message).join("; ") || answer.errors || "Shopify অর্ডার বানানো যায়নি।";
  throw new HttpError(422, /access|scope|permission/i.test(errors) ? "Shopify অ্যাপে write_orders অনুমতি দিন, তারপর আবার চেষ্টা করুন।" : errors.slice(0, 300));
}
