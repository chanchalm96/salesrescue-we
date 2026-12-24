"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel, quietBtn } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { AlertTriangle, Check, Package, PackagePlus, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type StockItem = {
  id: string;
  name: string;
  aliases: string;
  lowAlert: number;
  stockIn: number;
  sold: number;
  returned: number;
  available: number;
  low: boolean;
};
type StockPayload = { items: StockItem[]; lowCount?: number };

const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#10B981] px-5 text-sm font-semibold text-white transition hover:bg-[#059669] disabled:opacity-50 sr-on-fill";

type SyncView = {
  enabled: boolean;
  catalogAt: string | null;
  lowAlert: number;
  products: { id: string; name: string; sku: string | null; stock: number | null; low: boolean }[];
  pending: number;
  failed: { name: string; error: string | null; at: string }[];
  unmatched: { names: string; at: string }[];
  recent: { name: string; qty: number; kind: string; at: string }[];
  shopifyDomain: string | null;
  ask: boolean;
};
type SyncPayload = { website: boolean; platforms: string[]; apiKey: string; sync: SyncView };

/**
 * A shop with a website keeps its website's stock as the one stock (synced); a shop that sells only
 * through its Facebook page or order link keeps stock here directly.
 */
/** One-time OK for shops that may have been fixing website stock by hand. Also shown above the panel. */
export function StockSyncAsk({ onDone }: { onDone: (sync: SyncView) => void }) {
  const { tr, message } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="grid gap-3 rounded-2xl border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-3 text-sm text-white">
      <p className="leading-6">
        {tr(
          "আপনার সাইট SalesRescue-এর সাথে যুক্ত। এখন থেকে Facebook, Messenger বা হাতে লেখা অর্ডারের পার্সেল বুক হলে সাইটের স্টক নিজে থেকেই কমবে, আর ফেরত এলে বাড়বে। এসব অর্ডারের স্টক আর হাতে কমাতে হবে না।",
          "Your website is connected to SalesRescue. From now on, when an order from Facebook, Messenger or typed in is booked, your website's stock goes down by itself, and back up if it's returned. No need to fix stock by hand for these orders.",
        )}
      </p>
      {error ? <p className="text-[#FCA5A5]">{error}</p> : null}
      <div>
        <button
          type="button"
          className={primaryBtn}
          disabled={busy}
          onClick={() => {
            setBusy(true);
            api<{ sync: SyncView }>("/api/dashboard/stock-sync", { method: "POST", body: JSON.stringify({ enabled: true }) })
              .then((answer) => onDone(answer.sync))
              .catch((caught: unknown) => setError(message(caught instanceof Error ? caught.message : "কাজটি করা যায়নি।")))
              .finally(() => setBusy(false));
          }}
        >
          {tr("ঠিক আছে", "OK")}
        </button>
      </div>
    </div>
  );
}

export function StockTab() {
  const { tr, message } = useI18n();
  const [site, setSite] = useState<SyncPayload | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    api<SyncPayload>("/api/dashboard/stock-sync", { signal: controller.signal })
      .then(setSite)
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(message(caught instanceof Error ? caught.message : "ডেটা লোড করা যায়নি।"));
      });
    return () => controller.abort();
  }, [message]);
  if (!site) return <div className={`${panel} p-5 text-sm text-[#94A3B8]`}>{error || tr("লোড হচ্ছে…", "Loading…")}</div>;
  return site.website ? <SiteStock initial={site} /> : <DirectStock />;
}

const codeBox = "overflow-x-auto rounded-xl border border-white/10 bg-black/40 p-3 font-mono text-[12px] leading-5 text-[#A7F3D0]";

function SiteStock({ initial }: { initial: SyncPayload }) {
  const { tr, count, message, locale } = useI18n();
  const when = (iso: string) =>
    new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  const [sync, setSync] = useState(initial.sync);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [low, setLow] = useState(String(initial.sync.lowAlert));
  const [shop, setShop] = useState({ domain: "", token: "", clientId: "", clientSecret: "" });
  const [useClient, setUseClient] = useState(false);
  const has = (p: string) => initial.platforms.includes(p);

  async function post(body: Record<string, unknown>, done?: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const answer = await api<{ sync: SyncView; notice?: string }>("/api/dashboard/stock-sync", { method: "POST", body: JSON.stringify(body) });
      setSync(answer.sync);
      setNotice(answer.notice ? message(answer.notice) : done ?? "");
      return true;
    } catch (caught) {
      setError(message(caught instanceof Error ? caught.message : "কাজটি করা যায়নি।"));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const lowItems = sync.products.filter((p) => p.low);
  const base = typeof window === "undefined" ? "https://salesrescue.com" : window.location.origin;

  return (
    <div className="grid gap-5">
      {error ? (
        <p role="alert" className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5]">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-3 text-sm text-[#6EE7B7]">
          {notice}
        </p>
      ) : null}
      {sync.enabled && lowItems.length ? (
        <p className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-3 text-sm text-[#FCD34D]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {tr(
            `স্টক কম: ${lowItems.slice(0, 8).map((p) => p.name).join(", ")}${lowItems.length > 8 ? ` আরো ${count(lowItems.length - 8)}টা` : ""}।`,
            `Low stock: ${lowItems.slice(0, 8).map((p) => p.name).join(", ")}${lowItems.length > 8 ? ` and ${lowItems.length - 8} more` : ""}.`,
          )}
        </p>
      ) : null}

      <section className={`${panel} grid gap-4 p-5`}>
        <div>
          <h2 className="text-base font-semibold text-white">{tr("সাইটের স্টকের সাথে সিঙ্ক", "Sync with your website's stock")}</h2>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
            {tr(
              "আপনার সাইটের স্টকই আসল হিসাব। সাইটের অর্ডারে সাইট নিজেই স্টক কমায়। চালু করলে Facebook, Messenger, WhatsApp বা হাতে লেখা অর্ডারের পার্সেল বুক হলে সাইটের স্টকও কমবে, আর ফেরত এলে আবার বাড়বে। এতে সাইটে ভুল করে শেষ হওয়া পণ্য বিক্রি হবে না।",
              "Your website's stock is the one stock. Website orders are taken out by the website itself. When on, orders from Facebook, Messenger, WhatsApp or typed in also take stock out of your website once the parcel is booked, and put it back if it's returned, so the website never sells what you no longer have.",
            )}
          </p>
        </div>
        {sync.enabled ? (
          <p className="flex items-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-3 text-sm font-semibold text-[#6EE7B7]">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            {tr("সাইটের সাথে যুক্ত, স্টক নিজে থেকে মিলছে।", "Connected to your website, stock stays in step by itself.")}
          </p>
        ) : sync.ask ? (
          <StockSyncAsk onDone={(next) => setSync(next)} />
        ) : (
          <p className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-[#94A3B8]">
            {tr("নিচের ধাপ অনুযায়ী সাইট যুক্ত করলেই স্টক নিজে থেকে মিলতে শুরু করবে।", "Connect your website with the steps below and stock starts staying in step by itself.")}
          </p>
        )}
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void post({ lowAlert: low }, tr("রাখা হয়েছে।", "Saved."));
          }}
        >
          <label className="grid gap-1 text-xs text-[#94A3B8]">
            {tr("কতটায় নামলে সতর্ক করবে", "Warn when stock falls to")}
            <input className={`${darkField} w-28`} inputMode="numeric" value={low} onChange={(event) => setLow(event.target.value)} />
          </label>
          <button type="submit" className={quietBtn} disabled={busy}>
            {tr("রাখুন", "Save")}
          </button>
        </form>
      </section>

      {has("woocommerce") ? (
        <section className={`${panel} grid gap-2 p-5`}>
          <h3 className="text-sm font-semibold text-white">WooCommerce</h3>
          <p className="text-sm leading-6 text-[#94A3B8]">
            {tr(
              "SalesRescue প্লাগিন 2.2.0 বা নতুন বসান (পুরনো থাকলে আপডেট করুন), আর কিছু করতে হবে না। ৫ মিনিটের মধ্যে সাইটের পণ্য এখানে চলে আসবে। শুধু যেসব পণ্যে \"Manage stock\" চালু আছে, সেগুলোর স্টক বদলাবে।",
              "Install the SalesRescue plugin 2.2.0 or newer (update an older one); nothing else to do. Within 5 minutes your products appear here. Only products with \"Manage stock\" on are changed.",
            )}
          </p>
        </section>
      ) : null}

      {has("shopify") ? (
        <section className={`${panel} grid gap-3 p-5`}>
          <h3 className="text-sm font-semibold text-white">Shopify</h3>
          {sync.shopifyDomain ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-white">
              {tr("যুক্ত আছে:", "Connected:")} <span className="font-semibold">{sync.shopifyDomain}</span>
              <button type="button" className={quietBtn} disabled={busy} onClick={() => void post({ refresh: true }, tr("পণ্যের তালিকা আবার আনা হয়েছে।", "Product list refreshed."))}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                {tr("এখনই আনুন", "Refresh now")}
              </button>
              <button
                type="button"
                className={quietBtn}
                disabled={busy}
                onClick={() => {
                  if (!window.confirm(tr("Shopify থেকে বিচ্ছিন্ন করবেন?", "Disconnect Shopify?"))) return;
                  void api<{ sync: SyncView }>("/api/dashboard/stock-sync", { method: "DELETE" }).then((answer) => setSync(answer.sync));
                }}
              >
                {tr("বিচ্ছিন্ন করুন", "Disconnect")}
              </button>
            </div>
          ) : (
            <>
              <ol className="list-decimal space-y-1 pl-5 text-sm leading-6 text-[#94A3B8]">
                <li>{tr("Shopify অ্যাডমিনে Settings → Apps → Develop apps-এ একটা অ্যাপ বানান (নাম: SalesRescue)।", "In Shopify admin, go to Settings → Apps → Develop apps and create an app (name: SalesRescue).")}</li>
                <li>{tr("Admin API-তে এই অনুমতিগুলো দিন: read_products, read_inventory, write_inventory, read_locations।", "Give it these Admin API scopes: read_products, read_inventory, write_inventory, read_locations.")}</li>
                <li>{tr("অ্যাপ Install করে Admin API access token কপি করুন। (নতুন Dev Dashboard অ্যাপ হলে Client ID আর Client secret দিন।)", "Install the app and copy the Admin API access token. (For a newer Dev Dashboard app, use its Client ID and Client secret.)")}</li>
              </ol>
              <form
                className="grid gap-2 sm:grid-cols-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void post({ shopify: useClient ? { domain: shop.domain, clientId: shop.clientId, clientSecret: shop.clientSecret } : { domain: shop.domain, token: shop.token } }).then(
                    (ok) => ok && setShop({ domain: "", token: "", clientId: "", clientSecret: "" }),
                  );
                }}
              >
                <input className={darkField} value={shop.domain} onChange={(event) => setShop({ ...shop, domain: event.target.value })} placeholder="your-shop.myshopify.com" aria-label={tr("Shopify ঠিকানা", "Shopify address")} />
                {useClient ? (
                  <>
                    <input className={darkField} value={shop.clientId} onChange={(event) => setShop({ ...shop, clientId: event.target.value })} placeholder="Client ID" autoComplete="off" />
                    <input className={darkField} type="password" value={shop.clientSecret} onChange={(event) => setShop({ ...shop, clientSecret: event.target.value })} placeholder="Client secret" autoComplete="off" />
                  </>
                ) : (
                  <input className={darkField} type="password" value={shop.token} onChange={(event) => setShop({ ...shop, token: event.target.value })} placeholder="shpat_…" autoComplete="off" aria-label="Admin API access token" />
                )}
                <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                  <button type="submit" className={primaryBtn} disabled={busy || !shop.domain.trim() || (useClient ? !shop.clientId || !shop.clientSecret : !shop.token)}>
                    {tr("Shopify যুক্ত করুন", "Connect Shopify")}
                  </button>
                  <button type="button" className="text-xs text-[#94A3B8] underline" onClick={() => setUseClient(!useClient)}>
                    {useClient ? tr("টোকেন দিয়ে যুক্ত করব", "Use an access token instead") : tr("Client ID আর secret দিয়ে যুক্ত করব", "Use Client ID and secret instead")}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      ) : null}

      {has("custom") ? (
        <section className={`${panel} grid gap-2 p-5`}>
          <h3 className="text-sm font-semibold text-white">{tr("নিজের সাইট (ডেভেলপারের জন্য)", "Your own site (for your developer)")}</h3>
          <p className="text-sm leading-6 text-[#94A3B8]">
            {tr(
              "আপনার ডেভেলপারকে এই অংশটা পাঠান। সাইট মাঝে মাঝে পণ্যের তালিকা পাঠাবে, আর প্রতি কয়েক মিনিটে স্টক বদলের নির্দেশ নিয়ে কাজ শেষে জানাবে।",
              "Send this part to your developer. The site sends its product list now and then, and every few minutes picks up stock changes and reports back.",
            )}
          </p>
          <pre className={codeBox}>{`Header: X-SalesRescue-Key: ${initial.apiKey || "<your API key>"}

1) POST ${base}/api/plugin/stock
   { "products": [ { "id": "123", "name": "Red Saree", "sku": "RS-1", "stock": 14 } ] }
   (the whole list, e.g. every hour; only products whose stock you track)

2) POST ${base}/api/plugin/stock-moves   (every 5 minutes)
   { "ack": [ { "id": "<move id>", "ok": true, "stock": 13 } ] }   <- results of the last batch
   answer: { "enabled": true, "moves": [ { "id": "...", "productId": "123", "qty": -1, "kind": "sold" } ] }
   qty < 0: take out of stock (sold)   qty > 0: put back (returned)`}</pre>
        </section>
      ) : null}

      <section className={`${panel} grid gap-3 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">{tr("সাইটের পণ্য", "Website products")}</h3>
          <span className="text-xs text-[#94A3B8]">
            {sync.catalogAt ? tr(`শেষ হালনাগাদ: ${when(sync.catalogAt)}`, `Last updated: ${when(sync.catalogAt)}`) : tr("এখনো তালিকা আসেনি", "No list yet")}
            {sync.pending ? tr(` · ${count(sync.pending)}টা বদল বাকি`, ` · ${sync.pending} changes waiting`) : ""}
          </span>
        </div>
        {sync.failed.length ? (
          <div className="grid gap-2 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-3 text-sm text-[#FCA5A5]">
            {sync.failed.slice(0, 5).map((f, i) => (
              <span key={i}>
                {f.name}: {f.error}
              </span>
            ))}
            <div>
              <button type="button" className={quietBtn} disabled={busy} onClick={() => void post({ retry: true }, tr("আবার চেষ্টা হবে।", "Will try again."))}>
                {tr("আবার চেষ্টা করুন", "Try again")}
              </button>
            </div>
          </div>
        ) : null}
        {sync.unmatched.length ? (
          <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3 text-sm text-[#FCD34D]">
            {tr("এই অর্ডারগুলোর পণ্য সাইটের কোনো পণ্যের সাথে মেলেনি, তাই স্টক বদলায়নি: ", "These orders' products didn't match any website product, so stock wasn't changed: ")}
            {sync.unmatched.slice(0, 5).map((u) => u.names).join(" · ")}
            <span className="mt-1 block text-xs text-[#94A3B8]">{tr("অর্ডারে পণ্যের নাম সাইটের নামের মতো লিখলে মিলবে।", "Write product names in orders the way the website names them.")}</span>
          </div>
        ) : null}
        {sync.products.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">
            {tr("সাইট যুক্ত হলে এখানে সাইটের পণ্য আর স্টক দেখাবে।", "Once your website is connected, its products and stock show here.")}
          </p>
        ) : (
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#94A3B8]">
                  <th className="py-2 pr-3 font-semibold">{tr("পণ্য", "Product")}</th>
                  <th className="py-2 pl-2 text-right font-semibold">{tr("স্টক", "Stock")}</th>
                </tr>
              </thead>
              <tbody>
                {sync.products.map((p) => (
                  <tr key={p.id} className="border-t border-white/[0.06] text-white">
                    <td className="py-2 pr-3">
                      {p.name}
                      {p.sku ? <span className="ml-2 text-xs text-[#94A3B8]">{p.sku}</span> : null}
                    </td>
                    <td className={`py-2 pl-2 text-right font-numeric font-semibold ${p.low ? "text-[#FCD34D]" : "text-[#34D399]"}`}>{p.stock === null ? "—" : count(p.stock)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {sync.recent.length ? (
          <p className="text-xs leading-5 text-[#94A3B8]">
            {tr("সাম্প্রতিক বদল: ", "Recent changes: ")}
            {sync.recent
              .slice(0, 5)
              .map((r) => `${r.name} ${r.qty > 0 ? "+" : ""}${count(r.qty)}`)
              .join(" · ")}
          </p>
        ) : null}
      </section>
    </div>
  );
}

/** Products and how many are left. Sold = units in booked parcels (returns go back). */
function DirectStock() {
  const { tr, count, message } = useI18n();
  const [items, setItems] = useState<StockItem[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", stock: "", aliases: "", lowAlert: "3" });
  const [addFor, setAddFor] = useState<string | null>(null);
  const [addQty, setAddQty] = useState("");
  const [editFor, setEditFor] = useState<string | null>(null);
  const [edit, setEdit] = useState({ name: "", aliases: "", lowAlert: "" });

  useEffect(() => {
    const controller = new AbortController();
    api<StockPayload>("/api/dashboard/stock", { signal: controller.signal })
      .then((payload) => setItems(payload.items))
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(message(caught instanceof Error ? caught.message : "ডেটা লোড করা যায়নি।"));
      });
    return () => controller.abort();
  }, [message]);

  const run = useCallback(
    async (action: () => Promise<StockPayload>, done: string) => {
      setBusy(true);
      setError("");
      setNotice("");
      try {
        const payload = await action();
        setItems(payload.items);
        setNotice(done);
        return true;
      } catch (caught) {
        setError(message(caught instanceof Error ? caught.message : "কাজটি করা যায়নি।"));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [message],
  );

  async function addProduct(event: React.FormEvent) {
    event.preventDefault();
    const ok = await run(
      () => api<StockPayload>("/api/dashboard/stock", { method: "POST", body: JSON.stringify(form) }),
      tr("পণ্য যোগ হয়েছে।", "Product added."),
    );
    if (ok) setForm({ name: "", stock: "", aliases: "", lowAlert: "3" });
  }

  if (!items) {
    return <div className={`${panel} p-5 text-sm text-[#94A3B8]`}>{error || tr("লোড হচ্ছে…", "Loading…")}</div>;
  }

  const low = items.filter((item) => item.low);

  return (
    <div className="grid gap-5">
      {error ? (
        <p role="alert" className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5]">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-3 text-sm text-[#6EE7B7]">
          {notice}
        </p>
      ) : null}
      {low.length ? (
        <p className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-3 text-sm text-[#FCD34D]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {tr(`স্টক কম: ${low.map((item) => item.name).join(", ")}। নতুন মাল আনার সময় হয়েছে।`, `Low stock: ${low.map((item) => item.name).join(", ")}. Time to restock.`)}
        </p>
      ) : null}

      <section className={`${panel} grid gap-4 p-5`}>
        <div>
          <h2 className="text-base font-semibold text-white">{tr("পণ্য আর স্টক", "Products and stock")}</h2>
          <p className="mt-1 text-xs leading-5 text-[#94A3B8]">
            {tr(
              "অর্ডারে পণ্যের নাম থাকলে পার্সেল বুক হলেই স্টক কমে, ফেরত এলে আবার যোগ হয়। পণ্য যোগ করার পর বুক হওয়া পার্সেলই গোনা হয়।",
              "When an order names the product, stock goes down as soon as the parcel is booked and comes back if it's returned. Only parcels booked after you add the product count.",
            )}
          </p>
        </div>

        {items.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-white/15 p-5 text-sm text-[#94A3B8]">
            <Package className="h-5 w-5 shrink-0" aria-hidden="true" />
            {tr("এখনো কোনো পণ্য নেই। নিচে প্রথম পণ্যটা যোগ করুন।", "No products yet. Add your first one below.")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="text-left text-xs text-[#94A3B8]">
                  <th className="py-2 pr-3 font-semibold">{tr("পণ্য", "Product")}</th>
                  <th className="px-2 py-2 text-right font-semibold">{tr("আছে", "In stock")}</th>
                  <th className="px-2 py-2 text-right font-semibold">{tr("মোট আনা", "Added")}</th>
                  <th className="px-2 py-2 text-right font-semibold">{tr("বিক্রি", "Sold")}</th>
                  <th className="px-2 py-2 text-right font-semibold">{tr("ফেরত", "Returned")}</th>
                  <th className="py-2 pl-2 text-right font-semibold">{tr("কাজ", "Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-white/[0.06] align-top text-white">
                    <td className="py-2.5 pr-3">
                      <span className="font-semibold">{item.name}</span>
                      {item.aliases ? <span className="block text-xs text-[#94A3B8]">{tr("অন্য নাম: ", "Also: ")}{item.aliases}</span> : null}
                      {addFor === item.id ? (
                        <form
                          className="mt-2 flex flex-wrap gap-2"
                          onSubmit={(event) => {
                            event.preventDefault();
                            void run(
                              () => api<StockPayload>("/api/dashboard/stock", { method: "PATCH", body: JSON.stringify({ id: item.id, add: addQty }) }),
                              tr("স্টক হালনাগাদ হয়েছে।", "Stock updated."),
                            ).then((ok) => {
                              if (ok) {
                                setAddFor(null);
                                setAddQty("");
                              }
                            });
                          }}
                        >
                          <input
                            className={`${darkField} w-36`}
                            inputMode="numeric"
                            value={addQty}
                            onChange={(event) => setAddQty(event.target.value)}
                            placeholder={tr("যেমন ২০ বা -২", "e.g. 20 or -2")}
                            aria-label={tr("কতগুলো যোগ করবেন", "How many to add")}
                          />
                          <button type="submit" className={primaryBtn} disabled={busy || !addQty.trim()}>
                            {tr("যোগ করুন", "Add")}
                          </button>
                        </form>
                      ) : null}
                      {editFor === item.id ? (
                        <form
                          className="mt-2 grid gap-2 sm:grid-cols-3"
                          onSubmit={(event) => {
                            event.preventDefault();
                            void run(
                              () => api<StockPayload>("/api/dashboard/stock", { method: "PATCH", body: JSON.stringify({ id: item.id, ...edit }) }),
                              tr("পণ্য হালনাগাদ হয়েছে।", "Product updated."),
                            ).then((ok) => ok && setEditFor(null));
                          }}
                        >
                          <input className={darkField} value={edit.name} onChange={(event) => setEdit({ ...edit, name: event.target.value })} aria-label={tr("নাম", "Name")} />
                          <input
                            className={darkField}
                            value={edit.aliases}
                            onChange={(event) => setEdit({ ...edit, aliases: event.target.value })}
                            placeholder={tr("অন্য নাম, কমা দিয়ে", "Other names, with commas")}
                            aria-label={tr("অন্য নাম", "Other names")}
                          />
                          <div className="flex gap-2">
                            <input
                              className={`${darkField} w-20`}
                              inputMode="numeric"
                              value={edit.lowAlert}
                              onChange={(event) => setEdit({ ...edit, lowAlert: event.target.value })}
                              aria-label={tr("কতটায় সতর্ক করবে", "Warn at")}
                            />
                            <button type="submit" className={primaryBtn} disabled={busy}>
                              {tr("রাখুন", "Save")}
                            </button>
                          </div>
                        </form>
                      ) : null}
                    </td>
                    <td className={`px-2 py-2.5 text-right font-numeric text-base font-semibold ${item.low ? "text-[#FCD34D]" : "text-[#34D399]"}`}>{count(item.available)}</td>
                    <td className="px-2 py-2.5 text-right font-numeric">{count(item.stockIn)}</td>
                    <td className="px-2 py-2.5 text-right font-numeric">{count(item.sold)}</td>
                    <td className="px-2 py-2.5 text-right font-numeric">{count(item.returned)}</td>
                    <td className="py-2 pl-2">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          className={quietBtn}
                          title={tr("স্টক যোগ করুন", "Add stock")}
                          onClick={() => {
                            setAddFor(addFor === item.id ? null : item.id);
                            setEditFor(null);
                          }}
                        >
                          <PackagePlus className="h-4 w-4" aria-hidden="true" />
                          <span className="sr-only">{tr("স্টক যোগ করুন", "Add stock")}</span>
                        </button>
                        <button
                          type="button"
                          className={quietBtn}
                          title={tr("বদলান", "Edit")}
                          onClick={() => {
                            setEditFor(editFor === item.id ? null : item.id);
                            setAddFor(null);
                            setEdit({ name: item.name, aliases: item.aliases, lowAlert: String(item.lowAlert) });
                          }}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                          <span className="sr-only">{tr("বদলান", "Edit")}</span>
                        </button>
                        <button
                          type="button"
                          className={quietBtn}
                          title={tr("মুছুন", "Delete")}
                          onClick={() => {
                            if (window.confirm(tr(`"${item.name}" মুছে ফেলবেন? এর স্টকের হিসাবও মুছে যাবে।`, `Delete "${item.name}"? Its stock record goes too.`))) {
                              void run(() => api<StockPayload>(`/api/dashboard/stock?id=${item.id}`, { method: "DELETE" }), tr("পণ্য মুছে ফেলা হয়েছে।", "Product deleted."));
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-[#FCA5A5]" aria-hidden="true" />
                          <span className="sr-only">{tr("মুছুন", "Delete")}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={`${panel} grid gap-3 p-5`}>
        <h2 className="text-base font-semibold text-white">{tr("নতুন পণ্য", "New product")}</h2>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={addProduct}>
          <label className="grid gap-1 text-xs text-[#94A3B8]">
            {tr("পণ্যের নাম", "Product name")}
            <input className={darkField} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder={tr("যেমন: থ্রি-পিস", "e.g. Three-piece")} maxLength={80} />
          </label>
          <label className="grid gap-1 text-xs text-[#94A3B8]">
            {tr("এখন কতগুলো আছে", "How many you have now")}
            <input className={darkField} inputMode="numeric" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} placeholder="0" />
          </label>
          <label className="grid gap-1 text-xs text-[#94A3B8]">
            {tr("অন্য নাম (ঐচ্ছিক, কমা দিয়ে)", "Other names (optional, with commas)")}
            <input
              className={darkField}
              value={form.aliases}
              onChange={(event) => setForm({ ...form, aliases: event.target.value })}
              placeholder={tr("যেমন: three piece, 3 piece", "e.g. থ্রি পিস, 3 piece")}
              maxLength={300}
            />
          </label>
          <label className="grid gap-1 text-xs text-[#94A3B8]">
            {tr("কতটায় নামলে সতর্ক করবে", "Warn when it falls to")}
            <input className={darkField} inputMode="numeric" value={form.lowAlert} onChange={(event) => setForm({ ...form, lowAlert: event.target.value })} />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className={primaryBtn} disabled={busy || form.name.trim().length < 2}>
              <PackagePlus className="h-4 w-4" aria-hidden="true" />
              {tr("পণ্য যোগ করুন", "Add product")}
            </button>
          </div>
        </form>
        <p className="text-xs leading-5 text-[#94A3B8]">
          {tr(
            "কাস্টমার পণ্যের নাম নানাভাবে লেখেন। \"অন্য নাম\"-এ সেগুলো দিলে সব বানানেই মিলবে।",
            "Buyers spell product names in different ways. Put those in \"Other names\" so every spelling matches.",
          )}
        </p>
      </section>
    </div>
  );
}

/** At the top of the panel (owners only): the one-time OK, until it's given. */
export function StockSyncBanner() {
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api<SyncPayload>("/api/dashboard/stock-sync", { signal: controller.signal })
      .then((answer) => setAsk(answer.website && answer.sync.ask))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  if (!ask) return null;
  return (
    <div className="mb-4">
      <StockSyncAsk onDone={() => setAsk(false)} />
    </div>
  );
}
