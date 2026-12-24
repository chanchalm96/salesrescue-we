"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel, quietBtn } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { AlertTriangle, Package, PackagePlus, Pencil, Trash2 } from "lucide-react";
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

/** Products and how many are left. Sold = units in booked parcels (returns go back). */
export function StockTab() {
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
