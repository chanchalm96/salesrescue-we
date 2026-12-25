"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { panel } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { formatLeadWhen } from "@/lib/locale-format";
import { PackageX } from "lucide-react";
import { useEffect, useState } from "react";

type Item = { id: string; customer: string | null; phone: string | null; product: string | null; code: string | null; courier: string | null; returnedAt: string | null; state: "received" | "lost" | null; late: boolean };
type Data = { items: Item[]; waiting: number; late: number };

/** Returned parcels: mark each one received (back in stock) or lost/damaged (not back in stock). */
export function ReturnsCard() {
  const { tr, count, locale } = useI18n();
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState("");
  const [showDone, setShowDone] = useState(false);

  useEffect(() => {
    api<Data>("/api/dashboard/returns").then(setData, () => undefined);
  }, []);

  async function mark(id: string, state: "received" | "lost" | null) {
    setBusy(id);
    try {
      setData(await api<Data>("/api/dashboard/returns", { method: "POST", body: JSON.stringify({ id, state }) }));
    } finally {
      setBusy("");
    }
  }

  if (!data || !data.items.length) return null;
  const open = data.items.filter((i) => !i.state);
  const done = data.items.filter((i) => i.state);
  const list = showDone ? data.items : open;

  return (
    <section className={`${panel} p-5`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B]/15 text-[#FBBF24]">
          <PackageX className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold text-white">{tr("ফেরত পার্সেল হাতে পেয়েছেন?", "Got your returned parcels back?")}</h2>
          <p className="mt-1 text-xs leading-5 text-[#94A3B8]">
            {tr(
              "কুরিয়ার যেগুলো ফেরত দিয়েছে বলেছে। হাতে পেলে \"পেয়েছি\" দিন। হারিয়ে গেলে বা নষ্ট হলে \"পাইনি/নষ্ট\" দিন, তাহলে সেটা স্টকে ফেরত গোনা হবে না, আর কুরিয়ারের কাছে দাবি করতে পারবেন।",
              "Parcels the courier says it returned. Mark \"Got it\" when it's in hand. If it's lost or damaged, mark \"Lost/damaged\": it won't count back into stock, and you can claim it from the courier.",
            )}
          </p>
          {data.late ? (
            <p className="mt-2 rounded-xl bg-[#EF4444]/10 px-3 py-2 text-xs font-semibold text-[#F87171]">
              {tr(`${count(data.late)}টা পার্সেল ফেরত বলার ৭ দিন পরেও হাতে পাননি। কুরিয়ারের সাথে যোগাযোগ করুন।`, `${data.late} parcels still not back 7 days after the courier said returned. Contact the courier.`)}
            </p>
          ) : null}
        </div>
      </div>
      {list.length ? (
        <div className="mt-3 grid gap-2">
          {list.slice(0, 50).map((i) => (
            <div key={i.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm ${i.late ? "border-[#F87171]/40" : "border-white/10"}`}>
              <span className="min-w-0">
                <span className="block font-medium text-white">
                  {i.customer || i.phone || "—"}
                  {i.product ? <span className="font-normal text-[#94A3B8]"> · {i.product}</span> : null}
                </span>
                <span className="block text-xs text-[#94A3B8]">
                  <span className="font-numeric">{i.code}</span>
                  {i.returnedAt ? ` · ${tr("ফেরত", "returned")} ${formatLeadWhen(i.returnedAt, locale)}` : ""}
                </span>
              </span>
              {i.state ? (
                <span className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${i.state === "received" ? "bg-[#10B981]/15 text-[#34D399]" : "bg-[#EF4444]/15 text-[#F87171]"}`}>
                    {i.state === "received" ? tr("হাতে পেয়েছি", "Got it") : tr("পাইনি/নষ্ট", "Lost/damaged")}
                  </span>
                  <button type="button" className="text-xs text-[#94A3B8] underline" disabled={busy === i.id} onClick={() => void mark(i.id, null)}>
                    {tr("বদলান", "Change")}
                  </button>
                </span>
              ) : (
                <span className="flex gap-2">
                  <button type="button" disabled={busy === i.id} onClick={() => void mark(i.id, "received")} className="min-h-9 rounded-full bg-[#0F9D8A] px-3 text-xs font-semibold text-white">
                    {tr("পেয়েছি", "Got it")}
                  </button>
                  <button type="button" disabled={busy === i.id} onClick={() => void mark(i.id, "lost")} className="min-h-9 rounded-full border border-white/15 px-3 text-xs font-semibold text-[#F87171]">
                    {tr("পাইনি/নষ্ট", "Lost/damaged")}
                  </button>
                </span>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm text-[#34D399]">{tr("সব ফেরত পার্সেল হাতে পেয়েছেন।", "All returned parcels are back in hand.")}</p>
      )}
      {done.length ? (
        <button type="button" className="mt-3 text-xs font-semibold text-[#94A3B8] underline" onClick={() => setShowDone((v) => !v)}>
          {showDone ? tr("শুধু বাকিগুলো দেখান", "Show only the open ones") : tr(`আগে চিহ্ন দেওয়া ${count(done.length)}টাও দেখান`, `Also show the ${done.length} already marked`)}
        </button>
      ) : null}
    </section>
  );
}
