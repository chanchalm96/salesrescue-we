"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { PayoutFileCard } from "@/components/dashboard/payout-file-card";
import { ReturnsCard } from "@/components/dashboard/returns-card";
import { darkField, panel, quietBtn } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { ChevronLeft, ChevronRight, HandCoins, Info, Plus, Trash2, Truck, Undo2, Wallet } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type Costs = { productCostPct: number; packCost: number; chargeDhaka: number; chargeOutside: number };
type Summary = {
  due: number;
  dueDelivered: number;
  dueReturned: number;
  dueEstimated: number;
  transitCount: number;
  transitCod: number;
  lastSettledAt: string | null;
};
type Settlement = { id: string; expected: number; received: number; parcels: number; note: string | null; createdAt: string; undoable: boolean };
type Profit = {
  month: string;
  delivered: number;
  returned: number;
  sales: number;
  deliveryCost: number;
  returnCost: number;
  productCost: number;
  packCost: number;
  adSpend: number;
  otherCost: number;
  expenses?: Expense[];
  profit: number;
  returnRate: number | null;
};
type Expense = { id: string; date: string; kind: "ad" | "other"; amount: number; note: string | null; campaign?: string | null };
type AdRow = { key: string; orders: number; delivered: number; returned: number; revenue: number; spend: number };
type AdReport = { rows: AdRow[]; unassignedSpend: number; totalSpend: number; totalRevenue: number; tracked: number };
type Payload = {
  connected: boolean;
  balance: number | null;
  balanceError: string | null;
  summary: Summary;
  settlements: Settlement[];
  profit: Profit;
  ads?: AdReport;
  costs: Costs;
  currentMonth: string;
};

const BN_MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function shiftMonth(month: string, by: number): string {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, mon - 1 + by, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The Bangladesh calendar day of a timestamp, as "YYYY-MM-DD" for the short date formatter. */
function bdDay(iso: string): string {
  return new Date(new Date(iso).getTime() + 6 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Only digits; empty stays empty so a field can be cleared while typing. */
function digitsOnly(value: string): string {
  return value.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[^\d]/g, "").slice(0, 9);
}

export function MoneyTab({ onConnections }: { onConnections: () => void }) {
  const { tr, taka, count, digits, date, message, locale } = useI18n();
  const [data, setData] = useState<Payload | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(
    async (nextMonth: string | null, withBalance: boolean) => {
      try {
        const query = new URLSearchParams();
        if (nextMonth) query.set("month", nextMonth);
        if (withBalance) query.set("balance", "1");
        const next = await api<Payload>(`/api/dashboard/money?${query.toString()}`);
        setData((prev) => (withBalance || !prev ? next : { ...next, balance: prev.balance, balanceError: prev.balanceError }));
        setMonth(next.profit.month);
        setError("");
      } catch (caught) {
        setError(caught instanceof Error ? message(caught.message) : tr("হিসাব আনা যায়নি।", "Couldn't load your money."));
      }
    },
    [message, tr],
  );

  useEffect(() => {
    // Loading data for this tab when it opens; the state updates happen after the request returns.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(null, true);
  }, [load]);

  async function post(action: string, body: Record<string, unknown>) {
    setBusy(action);
    setError("");
    try {
      const next = await api<Payload>("/api/dashboard/money", { method: "POST", body: JSON.stringify({ action, month, ...body }) });
      setData((prev) => ({ ...next, balance: prev?.balance ?? null, balanceError: prev?.balanceError ?? null }));
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? message(caught.message) : tr("সেভ করা যায়নি।", "Couldn't save."));
      return false;
    } finally {
      setBusy("");
    }
  }

  if (!data) {
    return (
      <div className={`${panel} p-6 text-sm text-[#94A3B8]`}>
        {error ? <span className="text-[#FCA5A5]">{error}</span> : tr("হিসাব আনা হচ্ছে…", "Loading your money…")}
      </div>
    );
  }

  const hasParcels = data.summary.dueDelivered + data.summary.dueReturned + data.summary.transitCount > 0 || data.settlements.length > 0;
  const monthLabel = month ? `${(locale === "en" ? EN_MONTHS : BN_MONTHS)[Number(month.slice(5)) - 1]} ${digits(month.slice(0, 4))}` : "";

  return (
    <div className="grid gap-5">
      {error ? <p className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5]">{error}</p> : null}

      {!data.connected && !hasParcels ? (
        <section className={`${panel} p-5`}>
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-white">{tr("COD টাকার হিসাব নিজে থেকে হবে", "Your COD money, counted for you")}</p>
              <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
                {tr(
                  "Steadfast, Pathao বা Carrybee অ্যাকাউন্ট যুক্ত করে লিড থেকে পার্সেল পাঠালে এখানে দেখবেন কুরিয়ারের কাছে আপনার কত টাকা জমা, কত পার্সেল পথে আছে, ফেরতে কত খরচ হলো আর মাস শেষে আসল লাভ কত।",
                  "Connect Steadfast, Pathao or Carrybee and send parcels from your leads. You'll see how much money the courier is holding, what's on the way, what returns cost, and your real profit each month.",
                )}
              </p>
              <button type="button" className={`${quietBtn} mt-3`} onClick={onConnections}>
                {tr("কুরিয়ার যুক্ত করুন", "Connect a courier")}
              </button>
            </div>
          </div>
        </section>
      ) : (
        <DueCard data={data} busy={busy} onSettle={(received, note) => post("settle", { received, note })} />
      )}

      {data.connected ? <PayoutFileCard onDone={() => void load(month, false)} /> : null}
      {data.connected ? <ReturnsCard /> : null}

      <ProfitCard
        data={data}
        monthLabel={monthLabel}
        month={month}
        busy={busy}
        onMonth={(next) => void load(next, false)}
        onAddExpense={(expense) => post("expense-add", expense)}
        onDeleteExpense={(id) => post("expense-delete", { id })}
        onCosts={(costs) => post("costs", costs)}
      />

      {data.ads ? <AdReportCard ads={data.ads} monthLabel={monthLabel} /> : null}

      {data.settlements.length > 0 ? (
        <section className={`${panel} p-5`}>
          <h2 className="font-semibold text-white">{tr("পেমেন্টের খাতা", "Payout record")}</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">{tr("কুরিয়ার থেকে যতবার টাকা পেয়েছেন। কম পেলে লাল দেখাবে।", "Every payout you marked. Short payouts show in red.")}</p>
          <div className="mt-3 grid gap-2">
            {data.settlements.map((item) => {
              const diff = item.received - item.expected;
              return (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block font-semibold text-white">
                      {date(bdDay(item.createdAt))} · {taka(item.received)}
                    </span>
                    <span className="block text-xs text-[#94A3B8]">
                      {tr(`${count(item.parcels)}টি পার্সেল · হিসাবে ${taka(item.expected)}`, `${count(item.parcels)} parcels · expected ${taka(item.expected)}`)}
                      {item.note ? ` · ${item.note}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    {diff !== 0 ? (
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${diff < 0 ? "bg-[#EF4444]/15 text-[#FCA5A5]" : "bg-[#10B981]/15 text-[#34D399]"}`}>
                        {diff < 0 ? tr(`${taka(-diff)} কম`, `${taka(-diff)} short`) : tr(`${taka(diff)} বেশি`, `${taka(diff)} extra`)}
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#10B981]/15 px-2.5 py-1 text-xs font-semibold text-[#34D399]">{tr("মিলেছে", "Matched")}</span>
                    )}
                    {item.undoable ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-[#94A3B8] hover:bg-white/10"
                        disabled={busy === "undo"}
                        onClick={() => void post("undo", { id: item.id })}
                      >
                        <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {tr("বাতিল", "Undo")}
                      </button>
                    ) : null}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function DueCard({ data, busy, onSettle }: { data: Payload; busy: string; onSettle: (received: number | null, note: string) => Promise<boolean> }) {
  const { tr, taka, count, date } = useI18n();
  const [open, setOpen] = useState(false);
  const [received, setReceived] = useState("");
  const [note, setNote] = useState("");
  const s = data.summary;
  const balanceGap = data.balance !== null ? Math.round(data.balance - s.due) : 0;

  return (
    <section className={`${panel} overflow-hidden`}>
      <div className="grid gap-px bg-white/[0.06] sm:grid-cols-3">
        <div className="bg-[#101614] p-5 sm:col-span-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-[#94A3B8]">
            <HandCoins className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
            {tr("কুরিয়ারের কাছে আপনার টাকা", "Your money with the courier")}
          </p>
          <p className={`mt-2 font-numeric text-4xl font-bold tracking-tight ${s.due < 0 ? "text-[#FCA5A5]" : "text-white"}`}>{taka(s.due)}</p>
          <p className="mt-1 text-sm text-[#94A3B8]">
            {tr(
              `${count(s.dueDelivered)}টি ডেলিভারির টাকা, ${count(s.dueReturned)}টি ফেরতের চার্জ বাদ দিয়ে`,
              `${count(s.dueDelivered)} delivered, minus charges for ${count(s.dueReturned)} returned`,
            )}
          </p>
          {s.dueEstimated > 0 ? (
            <p className="mt-1 text-xs text-[#94A3B8]">
              {tr(`${count(s.dueEstimated)}টি পার্সেলের চার্জ আপনার দেওয়া হার ধরে আনুমানিক।`, `Charges for ${count(s.dueEstimated)} parcels are estimated from your rates.`)}
            </p>
          ) : null}
          {data.balance !== null ? (
            <p className="mt-3 rounded-xl bg-white/5 px-3 py-2 text-xs leading-5 text-[#CBD5E1]">
              {tr(`Steadfast প্যানেলে এখন ব্যালান্স: ${taka(data.balance)}`, `Steadfast balance right now: ${taka(data.balance)}`)}
              {Math.abs(balanceGap) >= 50
                ? tr(
                    " — হিসাবে পার্থক্য আছে। COD চার্জ বা আগের পার্সেলের টাকার জন্য হতে পারে, Steadfast প্যানেলে মিলিয়ে নিন।",
                    " — this differs from our count, often due to COD fees or older parcels. Check your Steadfast panel.",
                  )
                : ""}
            </p>
          ) : null}
          {!open ? (
            <button
              type="button"
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#10B981] px-5 text-sm font-semibold text-white hover:bg-[#0EA371] disabled:opacity-50"
              disabled={s.dueDelivered + s.dueReturned === 0}
              onClick={() => {
                setReceived(String(Math.max(0, s.due)));
                setOpen(true);
              }}
            >
              <Wallet className="h-4 w-4" aria-hidden="true" />
              {tr("কুরিয়ার থেকে টাকা পেয়েছি", "I got paid by the courier")}
            </button>
          ) : null}
          {!open && s.dueDelivered + s.dueReturned === 0 ? (
            <p className="mt-2 text-xs text-[#94A3B8]">{tr("নতুন পার্সেল ডেলিভারি বা ফেরত হলে বোতামটা চালু হবে।", "The button turns on once a new parcel is delivered or returned.")}</p>
          ) : null}
          {!open ? null : (
            <form
              className="mt-4 grid gap-3 rounded-2xl border border-white/10 p-4"
              onSubmit={async (event) => {
                event.preventDefault();
                const ok = await onSettle(received === "" ? null : Number(received), note);
                if (ok) {
                  setOpen(false);
                  setNote("");
                }
              }}
            >
              <label className="grid gap-1.5 text-sm font-medium text-white/80">
                {tr("কত টাকা হাতে পেলেন?", "How much did you receive?")}
                <input className={darkField} inputMode="numeric" value={received} onChange={(event) => setReceived(digitsOnly(event.target.value))} />
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-white/80">
                {tr("নোট (ঐচ্ছিক)", "Note (optional)")}
                <input
                  className={darkField}
                  value={note}
                  maxLength={200}
                  placeholder={tr("যেমন: bKash এ পেয়েছি", "e.g. received in bKash")}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
              <p className="text-xs leading-5 text-[#94A3B8]">
                {tr(
                  "এখন পর্যন্ত ডেলিভারি/ফেরত হওয়া সব পার্সেল এই পেমেন্টে ধরা হবে। কম পেলে খাতায় লাল দেখাবে।",
                  "Every parcel delivered or returned so far joins this payout. A short payout shows in red in your record.",
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="inline-flex min-h-11 items-center rounded-full bg-[#10B981] px-5 text-sm font-semibold text-white disabled:opacity-50" disabled={busy === "settle"}>
                  {busy === "settle" ? tr("সেভ হচ্ছে…", "Saving…") : tr("হিসাব মেলান", "Save payout")}
                </button>
                <button type="button" className={quietBtn} onClick={() => setOpen(false)}>
                  {tr("থাক", "Cancel")}
                </button>
              </div>
            </form>
          )}
        </div>
        <div className="grid gap-px bg-white/[0.06]">
          <div className="bg-[#101614] p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-[#94A3B8]">
              <Truck className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
              {tr("পথে আছে", "On the way")}
            </p>
            <p className="mt-2 font-numeric text-2xl font-bold text-white">{taka(s.transitCod)}</p>
            <p className="text-xs text-[#94A3B8]">{tr(`${count(s.transitCount)}টি পার্সেল`, `${count(s.transitCount)} parcels`)}</p>
          </div>
          <div className="bg-[#101614] p-5">
            <p className="text-sm font-semibold text-[#94A3B8]">{tr("শেষ পেমেন্ট", "Last payout")}</p>
            <p className="mt-2 text-lg font-semibold text-white">{s.lastSettledAt ? date(bdDay(s.lastSettledAt)) : tr("এখনো নেই", "None yet")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function ProfitCard({
  data,
  month,
  monthLabel,
  busy,
  onMonth,
  onAddExpense,
  onDeleteExpense,
  onCosts,
}: {
  data: Payload;
  month: string | null;
  monthLabel: string;
  busy: string;
  onMonth: (month: string) => void;
  onAddExpense: (expense: { date: string; kind: "ad" | "other"; amount: number; note: string; campaign?: string }) => Promise<boolean>;
  onDeleteExpense: (id: string) => Promise<boolean>;
  onCosts: (costs: Costs) => Promise<boolean>;
}) {
  const { tr, taka, count, percent } = useI18n();
  const p = data.profit;
  const [kind, setKind] = useState<"ad" | "other">("ad");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [campaign, setCampaign] = useState("");
  const [day, setDay] = useState("");
  const campaignNames = (data.ads?.rows ?? []).map((r) => r.key).filter((k) => !k.startsWith("__"));
  const [costsOpen, setCostsOpen] = useState(data.costs.productCostPct === 0);
  const [costs, setCosts] = useState({
    productCostPct: String(data.costs.productCostPct || ""),
    packCost: String(data.costs.packCost || ""),
    chargeDhaka: String(data.costs.chargeDhaka),
    chargeOutside: String(data.costs.chargeOutside),
  });
  const [seenMonth, setSeenMonth] = useState(p.month);
  if (seenMonth !== p.month) {
    // A different month was loaded: start its expense form afresh.
    setSeenMonth(p.month);
    setDay("");
  }
  // Today in Bangladesh, read once when the card opens.
  const [today] = useState(() => new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10));
  const monthEnd = (() => {
    const [y, m] = p.month.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    return last < today ? last : today;
  })();
  const formDay = day || monthEnd;
  const expenses = p.expenses ?? [];
  const currentMonth = data.currentMonth;
  const rows: { label: string; value: number; hint?: string }[] = [
    { label: tr("ডেলিভারি চার্জ", "Delivery charges"), value: p.deliveryCost },
    { label: tr("ফেরত পার্সেলের চার্জ", "Return charges"), value: p.returnCost, hint: tr(`${count(p.returned)}টি ফেরত`, `${count(p.returned)} returned`) },
    {
      label: tr("পণ্যের খরচ", "Product cost"),
      value: p.productCost,
      hint: data.costs.productCostPct ? tr(`বিক্রির ${count(data.costs.productCostPct)}%`, `${count(data.costs.productCostPct)}% of sales`) : tr("সেট করা নেই", "Not set"),
    },
    { label: tr("প্যাকেজিং", "Packaging"), value: p.packCost },
    { label: tr("বিজ্ঞাপন", "Ads"), value: p.adSpend },
    { label: tr("অন্যান্য খরচ", "Other costs"), value: p.otherCost },
  ];

  return (
    <section className={`${panel} p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-white">{tr("আসল লাভ", "Real profit")}</h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">{tr("যে মাসে পার্সেল ডেলিভারি বা ফেরত হয়েছে, সেই মাসে ধরা হয়।", "Counted in the month each parcel was delivered or returned.")}</p>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-white/10 p-1">
          <button type="button" className="rounded-full p-1.5 text-white hover:bg-white/10" aria-label={tr("আগের মাস", "Previous month")} onClick={() => month && onMonth(shiftMonth(month, -1))}>
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="min-w-28 px-1 text-center text-sm font-semibold text-white">{monthLabel}</span>
          <button
            type="button"
            className="rounded-full p-1.5 text-white hover:bg-white/10 disabled:opacity-30"
            aria-label={tr("পরের মাস", "Next month")}
            disabled={!month || month >= currentMonth}
            onClick={() => month && onMonth(shiftMonth(month, 1))}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-[#94A3B8]">{tr("বিক্রি (হাতে আসা COD)", "Sales (COD collected)")}</span>
            <span className="font-numeric text-lg font-semibold text-white">{taka(p.sales)}</span>
          </div>
          <p className="text-xs text-[#94A3B8]">
            {tr(`${count(p.delivered)}টি ডেলিভারি`, `${count(p.delivered)} delivered`)}
            {p.returnRate !== null ? tr(` · ফেরতের হার ${percent(p.returnRate)}`, ` · return rate ${percent(p.returnRate)}`) : ""}
          </p>
          <div className="mt-3 grid gap-1.5 border-t border-white/10 pt-3">
            {rows.map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-[#CBD5E1]">
                  {row.label}
                  {row.hint ? <span className="ml-1 text-xs text-[#94A3B8]">({row.hint})</span> : null}
                </span>
                <span className="font-numeric text-[#FCA5A5]">{row.value ? `− ${taka(row.value)}` : taka(0)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-white/10 pt-3">
            <span className="font-semibold text-white">{p.profit < 0 ? tr("লোকসান", "Loss") : tr("লাভ", "Profit")}</span>
            <span className={`font-numeric text-2xl font-bold ${p.profit < 0 ? "text-[#FCA5A5]" : "text-[#34D399]"}`}>{taka(p.profit)}</span>
          </div>
          {data.costs.productCostPct === 0 ? (
            <p className="mt-3 flex gap-2 rounded-xl bg-[#F59E0B]/10 px-3 py-2 text-xs leading-5 text-[#FBBF24]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {tr("পণ্যের খরচ % বসান (নিচে), নাহলে লাভ আসলের চেয়ে বেশি দেখাবে।", "Set your product cost % below, or profit will look higher than it is.")}
            </p>
          ) : null}
        </div>

        <div className="grid content-start gap-4">
          <div className="grid gap-3 rounded-2xl border border-white/10 p-4">
            <div>
              <p className="text-sm font-semibold text-white">{tr(`${monthLabel}-এর খরচ`, `Costs for ${monthLabel}`)}</p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                {tr("যতবার খরচ হয় ততবার তারিখসহ লিখুন। মাসের মোট নিজে থেকেই যোগ হবে।", "Write down each expense with its date, as often as it happens. The month's total adds up by itself.")}
              </p>
            </div>
            <form
              className="grid gap-2"
              onSubmit={async (event) => {
                event.preventDefault();
                const value = Number(amount || 0);
                if (value <= 0) return;
                const ok = await onAddExpense({ date: formDay, kind, amount: value, note: note.trim(), campaign: kind === "ad" ? campaign.trim() : "" });
                if (ok) {
                  setAmount("");
                  setNote("");
                  setCampaign("");
                }
              }}
            >
              <div role="radiogroup" aria-label={tr("খরচের ধরন", "Expense type")} className="flex flex-wrap gap-2">
                {(["ad", "other"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={kind === option}
                    onClick={() => setKind(option)}
                    className={`min-h-9 rounded-full border px-4 text-sm font-semibold ${kind === option ? "border-transparent bg-[#0F9D8A] text-white" : "border-white/10 text-[#CBD5E1]"}`}
                  >
                    {option === "ad" ? tr("বিজ্ঞাপন", "Ads") : tr("অন্যান্য", "Other")}
                  </button>
                ))}
              </div>
              <div className="grid gap-2 sm:grid-cols-[1fr_1fr]">
                <label className="grid gap-1 text-xs font-medium text-white/80">
                  {tr("টাকা", "Amount (৳)")}
                  <input className={darkField} inputMode="numeric" placeholder="3000" value={amount} onChange={(event) => setAmount(digitsOnly(event.target.value))} />
                </label>
                <label className="grid gap-1 text-xs font-medium text-white/80">
                  {tr("তারিখ", "Date")}
                  <input className={darkField} type="date" min={`${p.month}-01`} max={monthEnd} value={formDay} onChange={(event) => setDay(event.target.value)} />
                </label>
              </div>
              {kind === "ad" ? (
                <label className="grid gap-1 text-xs font-medium text-white/80">
                  {tr("কোন ক্যাম্পেইন (ঐচ্ছিক)", "Which campaign (optional)")}
                  <input
                    className={darkField}
                    maxLength={120}
                    list="sr-campaigns"
                    placeholder={tr("Ads Manager-এ ক্যাম্পেইনের যে নাম", "The campaign name in Ads Manager")}
                    value={campaign}
                    onChange={(event) => setCampaign(event.target.value)}
                  />
                  <datalist id="sr-campaigns">
                    {campaignNames.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </label>
              ) : null}
              <label className="grid gap-1 text-xs font-medium text-white/80">
                {tr("নোট (ঐচ্ছিক)", "Note (optional)")}
                <input
                  className={darkField}
                  maxLength={120}
                  placeholder={kind === "ad" ? tr("যেমন: Facebook boost, নতুন জামার পোস্ট", "e.g. Facebook boost, new dress post") : tr("যেমন: দোকান ভাড়া", "e.g. shop rent")}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
              <button type="submit" className={`${quietBtn} w-fit gap-1.5`} disabled={busy === "expense-add" || Number(amount || 0) <= 0}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {busy === "expense-add" ? tr("যোগ হচ্ছে…", "Adding…") : tr("খরচ যোগ করুন", "Add expense")}
              </button>
            </form>
            {expenses.length ? (
              <ul className="grid gap-1.5 border-t border-white/10 pt-3">
                {expenses.map((expense) => (
                  <li key={expense.id} className="flex items-center gap-3 text-sm">
                    <span className="font-numeric w-20 shrink-0 text-xs text-[#94A3B8]">{dayLabel(expense.date, tr)}</span>
                    <span className="min-w-0 flex-1 truncate text-[#CBD5E1]">
                      {expense.kind === "ad" ? tr("বিজ্ঞাপন", "Ads") : tr("অন্যান্য", "Other")}
                      {expense.note ? <span className="text-[#94A3B8]"> · {expense.note}</span> : null}
                    </span>
                    <span className="font-numeric shrink-0 text-white">{taka(expense.amount)}</span>
                    <button
                      type="button"
                      className="shrink-0 rounded-full p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-[#FCA5A5] disabled:opacity-40"
                      aria-label={tr("এই খরচ মুছুন", "Delete this expense")}
                      disabled={busy !== ""}
                      onClick={() => {
                        if (window.confirm(tr(`${taka(expense.amount)} খরচটা মুছবেন?`, `Delete this ${taka(expense.amount)} expense?`))) void onDeleteExpense(expense.id);
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
                <li className="mt-1 flex justify-between border-t border-white/10 pt-2 text-sm font-semibold text-white">
                  <span>{tr(`মোট · বিজ্ঞাপন ${taka(p.adSpend)} · অন্যান্য ${taka(p.otherCost)}`, `Total · ads ${taka(p.adSpend)} · other ${taka(p.otherCost)}`)}</span>
                  <span className="font-numeric">{taka(p.adSpend + p.otherCost)}</span>
                </li>
              </ul>
            ) : null}
          </div>

          <div className="rounded-2xl border border-white/10 p-4">
            <button type="button" className="flex w-full items-center justify-between text-left text-sm font-semibold text-white" onClick={() => setCostsOpen((value) => !value)}>
              {tr("খরচের হার (একবার বসালেই চলবে)", "Cost rates (set once)")}
              <ChevronRight className={`h-4 w-4 transition ${costsOpen ? "rotate-90" : ""}`} aria-hidden="true" />
            </button>
            {costsOpen ? (
              <form
                className="mt-3 grid gap-3"
                onSubmit={async (event) => {
                  event.preventDefault();
                  const ok = await onCosts({
                    productCostPct: Number(costs.productCostPct || 0),
                    packCost: Number(costs.packCost || 0),
                    chargeDhaka: Number(costs.chargeDhaka || 0),
                    chargeOutside: Number(costs.chargeOutside || 0),
                  });
                  if (ok && Number(costs.productCostPct || 0) > 0) setCostsOpen(false);
                }}
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-sm font-medium text-white/80">
                    {tr("পণ্যের খরচ (বিক্রির কত %)", "Product cost (% of sales)")}
                    <input
                      className={darkField}
                      inputMode="numeric"
                      placeholder={tr("যেমন 55", "e.g. 55")}
                      value={costs.productCostPct}
                      onChange={(event) => setCosts({ ...costs, productCostPct: digitsOnly(event.target.value).slice(0, 2) })}
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium text-white/80">
                    {tr("প্রতি পার্সেলে প্যাকেজিং (৳)", "Packaging per parcel (৳)")}
                    <input className={darkField} inputMode="numeric" placeholder="0" value={costs.packCost} onChange={(event) => setCosts({ ...costs, packCost: digitsOnly(event.target.value) })} />
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium text-white/80">
                    {tr("ঢাকার ভেতরে ডেলিভারি চার্জ (৳)", "Delivery charge inside Dhaka (৳)")}
                    <input className={darkField} inputMode="numeric" value={costs.chargeDhaka} onChange={(event) => setCosts({ ...costs, chargeDhaka: digitsOnly(event.target.value) })} />
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium text-white/80">
                    {tr("ঢাকার বাইরে ডেলিভারি চার্জ (৳)", "Delivery charge outside Dhaka (৳)")}
                    <input className={darkField} inputMode="numeric" value={costs.chargeOutside} onChange={(event) => setCosts({ ...costs, chargeOutside: digitsOnly(event.target.value) })} />
                  </label>
                </div>
                <p className="text-xs leading-5 text-[#94A3B8]">
                  {tr(
                    "কুরিয়ারের ওয়েবহুক চালু থাকলে প্রতিটা পার্সেলের আসল চার্জ নিজে থেকে আসে। ডেলিভারি চার্জের হার শুধু তখনই কাজে লাগে যখন আসল চার্জ জানা নেই।",
                    "With the courier webhook on, each parcel's real charge comes in by itself. These rates are only used when it isn't known.",
                  )}
                </p>
                <button type="submit" className={`${quietBtn} w-fit`} disabled={busy === "costs"}>
                  {busy === "costs" ? tr("সেভ হচ্ছে…", "Saving…") : tr("সেভ করুন", "Save")}
                </button>
              </form>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** "২৫ ডিসে" / "25 Dec" for an expense's date. */
function dayLabel(date: string, tr: (bn: string, en: string) => string): string {
  const [, m, d] = date.split("-").map(Number);
  const bnDay = String(d).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)]);
  return tr(`${bnDay} ${BN_MONTHS[m - 1]}`, `${d} ${EN_MONTHS[m - 1].slice(0, 3)}`);
}

const UTM_PARAMS = "utm_source=facebook&utm_campaign={{campaign.name}}&utm_content={{ad.name}}";

/** Which ad brought which sales this month, with spend and return on ad spend (ROAS). */
function AdReportCard({ ads, monthLabel }: { ads: AdReport; monthLabel: string }) {
  const { tr, taka, count } = useI18n();
  const [copied, setCopied] = useState(false);
  const [help, setHelp] = useState(ads.tracked === 0);
  const roas = (revenue: number, spend: number) => (spend > 0 ? `${(revenue / spend).toFixed(1)}x` : "—");
  const name = (key: string) =>
    key === "__none" ? tr("বিজ্ঞাপন চেনা যায়নি", "Ad not known") : key === "__fb" ? tr("Facebook বিজ্ঞাপন (নাম ছাড়া)", "Facebook ad (no name)") : key;
  return (
    <section className={`${panel} p-5`}>
      <h2 className="font-semibold text-white">{tr("কোন বিজ্ঞাপন থেকে কত বিক্রি", "Sales by ad")}</h2>
      <p className="mt-1 text-xs leading-5 text-[#94A3B8]">
        {tr(
          `${monthLabel}-এ আসা অর্ডার। বিক্রি মানে শুধু ডেলিভারি হওয়া পার্সেলের টাকা, তাই ফেক বা ফেরত অর্ডার এখানে গোনা হয় না।`,
          `Orders that came in ${monthLabel}. Sales means money from delivered parcels only, so fake or returned orders don't count.`,
        )}
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-white/10 px-2 py-3">
          <p className="text-xs text-[#94A3B8]">{tr("বিজ্ঞাপন খরচ", "Ad spend")}</p>
          <p className="mt-1 font-semibold text-white">{taka(ads.totalSpend)}</p>
        </div>
        <div className="rounded-xl border border-white/10 px-2 py-3">
          <p className="text-xs text-[#94A3B8]">{tr("ডেলিভারি হওয়া বিক্রি", "Delivered sales")}</p>
          <p className="mt-1 font-semibold text-white">{taka(ads.totalRevenue)}</p>
        </div>
        <div className="rounded-xl border border-white/10 px-2 py-3">
          <p className="text-xs text-[#94A3B8]">{tr("প্রতি ১ টাকা খরচে বিক্রি", "Sales per ৳1 spent")}</p>
          <p className="mt-1 font-semibold text-[#34D399]">{roas(ads.totalRevenue, ads.totalSpend)}</p>
        </div>
      </div>
      {ads.rows.length ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-xs text-[#94A3B8]">
                <th className="py-2 pr-2 font-medium">{tr("ক্যাম্পেইন", "Campaign")}</th>
                <th className="px-2 py-2 text-right font-medium">{tr("অর্ডার", "Orders")}</th>
                <th className="px-2 py-2 text-right font-medium">{tr("ডেলিভারি", "Delivered")}</th>
                <th className="px-2 py-2 text-right font-medium">{tr("ফেরত", "Returned")}</th>
                <th className="px-2 py-2 text-right font-medium">{tr("বিক্রি", "Sales")}</th>
                <th className="px-2 py-2 text-right font-medium">{tr("খরচ", "Spend")}</th>
                <th className="py-2 pl-2 text-right font-medium">ROAS</th>
              </tr>
            </thead>
            <tbody>
              {ads.rows.map((r) => (
                <tr key={r.key} className="border-t border-white/[0.06] text-[#E2E8F0]">
                  <td className={`max-w-[200px] truncate py-2 pr-2 ${r.key.startsWith("__") ? "text-[#94A3B8]" : "font-medium"}`} title={name(r.key)}>
                    {name(r.key)}
                  </td>
                  <td className="px-2 py-2 text-right">{count(r.orders)}</td>
                  <td className="px-2 py-2 text-right">{count(r.delivered)}</td>
                  <td className="px-2 py-2 text-right">{r.returned ? <span className="text-[#F87171]">{count(r.returned)}</span> : count(0)}</td>
                  <td className="px-2 py-2 text-right">{taka(r.revenue)}</td>
                  <td className="px-2 py-2 text-right">{r.spend ? taka(r.spend) : "—"}</td>
                  <td className="py-2 pl-2 text-right font-semibold">{roas(r.revenue, r.spend)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {ads.unassignedSpend > 0 ? (
        <p className="mt-2 text-xs text-[#94A3B8]">
          {tr(
            `${taka(ads.unassignedSpend)} বিজ্ঞাপন খরচে ক্যাম্পেইনের নাম দেওয়া নেই, তাই সেটা শুধু মোট হিসাবে আছে।`,
            `${taka(ads.unassignedSpend)} of ad spend has no campaign name, so it only counts in the total.`,
          )}
        </p>
      ) : null}
      <button type="button" className="mt-3 text-sm font-semibold text-[#34D399] underline" onClick={() => setHelp((v) => !v)}>
        {tr("কোন বিজ্ঞাপন থেকে অর্ডার এলো, সেটা কীভাবে ধরবে?", "How does it know which ad an order came from?")}
      </button>
      {help ? (
        <div className="mt-2 grid gap-2 rounded-xl border border-white/10 p-3 text-sm leading-6 text-[#CBD5E1]">
          <p>
            {tr(
              "একবার করলেই হবে: Ads Manager-এ বিজ্ঞাপনের লিংক যেখানে দেন, তার নিচে \"URL parameters\" ঘরে এটা বসান। লিংক হবে আপনার ল্যান্ডিং পেজ বা অর্ডার লিংক।",
              "Do this once: in Ads Manager, under the ad's link, paste this into \"URL parameters\". The link should be your landing page or order link.",
            )}
          </p>
          <code className="break-all rounded-lg bg-black/30 px-3 py-2 text-xs text-[#A7F3D0]">{UTM_PARAMS}</code>
          <button
            type="button"
            className={`${quietBtn} w-fit`}
            onClick={() => {
              void navigator.clipboard?.writeText(UTM_PARAMS).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              });
            }}
          >
            {copied ? tr("কপি হয়েছে", "Copied") : tr("কপি করুন", "Copy")}
          </button>
          <p className="text-xs text-[#94A3B8]">
            {tr(
              "এরপর অর্ডারগুলো ক্যাম্পেইনের নামে আলাদা দেখাবে। খরচ লেখার সময় একই ক্যাম্পেইনের নাম দিলে প্রতিটার ROAS দেখবেন। WooCommerce/Shopify-র অর্ডারে এখনো বিজ্ঞাপন ধরা হয় না।",
              "Orders then show up by campaign name. Write the same campaign name when adding ad spend to see each one's ROAS. WooCommerce/Shopify orders aren't tracked yet.",
            )}
          </p>
        </div>
      ) : null}
    </section>
  );
}
