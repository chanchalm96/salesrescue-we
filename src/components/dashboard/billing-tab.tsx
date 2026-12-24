"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { formatFullDate } from "@/lib/locale-format";
import { courierLimitText, FEATURE_LABELS, FEATURE_ORDER, leadLimitText } from "@/lib/plan-copy";
import type { StoreAccessView } from "@/lib/view-types";
import { Check, CheckCircle2, Clock, Copy, Lock, Sparkles, XCircle } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Plan = {
  id: string;
  name: string;
  priceMonthly: number;
  description: string | null;
  isPopular?: boolean;
  isTrial?: boolean;
  leadLimit: number | null;
  courierChecksDay: number;
  features: string[];
};
type Usage = {
  leadsUsed: number;
  leadLimit: number | null;
  period: "trial" | "month";
  courierUsed: number;
  courierLimit: number;
  features: string[];
};
type Payment = {
  id: string;
  planName: string | null;
  amount: number;
  months: number;
  method: string;
  trxId: string | null;
  status: "pending" | "approved" | "rejected";
  note: string | null;
  createdAt: string;
};
type BillingData = {
  access: StoreAccessView;
  trialDays: number;
  usage: Usage;
  currentPlan: Plan | null;
  plans: Plan[];
  payment: { bkashNumber: string; nagadNumber: string; instructions: string };
  payments: Payment[];
};

/**
 * Plan/trial notice. A calm one (trial with time left) shows only on Home so it doesn't
 * crowd every page; anything urgent (trial ending soon, unpaid, locked) shows everywhere.
 */
export function AccessBanner({ access, onBilling, home }: { access: StoreAccessView; onBilling: () => void; home: boolean }) {
  const { locale, count } = useI18n();
  const date = (iso: string) => formatFullDate(iso, locale);
  const bn = locale === "bn";
  const trial = Boolean(access.trial);
  if (access.state === "active" && !trial && (access.daysLeft ?? 99) > 5) return null;
  const calm = trial && access.state === "active" && (access.daysLeft ?? 99) > 3;
  if (calm && !home) return null;
  const tone = calm
    ? "border-[#10B981]/35 bg-[#10B981]/10 text-[#A7F3D0]"
    : access.state === "active"
      ? "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FCD34D]"
      : "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]";
  let text = "";
  if (trial && access.state === "active") {
    text = bn
      ? `ফ্রি ট্রায়াল চলছে, আর ${count(access.daysLeft ?? 0)} দিন বাকি। সব ফিচার চালু আছে, তবে সীমা কম। পছন্দের প্যাকেজ নিলে সীমা বাড়বে।`
      : `Free trial: ${count(access.daysLeft ?? 0)} days left. Every feature is on with lower limits. Pick a plan to raise them.`;
  } else if (trial && access.state === "grace") {
    text = bn
      ? `ফ্রি ট্রায়াল শেষ। ${count(access.graceDaysLeft ?? 0)} দিনের মধ্যে প্যাকেজ নিলে কিছুই বন্ধ হবে না।`
      : `Your free trial has ended. Pick a plan within ${count(access.graceDaysLeft ?? 0)} days and nothing stops.`;
  } else if (trial && access.state === "locked") {
    text = bn
      ? "ফ্রি ট্রায়াল শেষ। লিড জমা হচ্ছে, কোনো ডেটা হারাবে না; তবে SMS, রিস্ক চেক আর অ্যালার্ট বন্ধ। প্যাকেজ নিলেই আবার চালু হবে।"
      : "Your free trial has ended. Leads are still saved, nothing is lost; SMS, risk checks and alerts are off until you pick a plan.";
  } else if (access.state === "active") {
    text = bn
      ? `প্যাকেজের মেয়াদ আর ${count(access.daysLeft ?? 0)} দিন বাকি। সময়মতো পেমেন্ট করে রাখুন।`
      : `Your plan ends in ${count(access.daysLeft ?? 0)} days. Pay ahead to keep things running.`;
  } else if (access.state === "grace") {
    text = bn
      ? `প্যাকেজের মেয়াদ শেষ। ${count(access.graceDaysLeft ?? 0)} দিনের মধ্যে পেমেন্ট না করলে SMS, রিস্ক চেক আর অ্যালার্ট বন্ধ হয়ে যাবে।`
      : `Your plan has ended. Pay within ${count(access.graceDaysLeft ?? 0)} days or SMS, risk checks and alerts will stop.`;
  } else if (access.state === "suspended") {
    text = bn ? "আপনার অ্যাকাউন্ট সাময়িক বন্ধ আছে। সাপোর্টে যোগাযোগ করুন।" : "Your account is on hold. Please contact support.";
  } else {
    text = access.paidUntil
      ? bn
        ? `প্যাকেজের মেয়াদ ${date(access.paidUntil)} তারিখে শেষ হয়েছে। SMS, রিস্ক চেক আর অ্যালার্ট এখন বন্ধ। পেমেন্ট করলেই আবার চালু হবে।`
        : `Your plan ended on ${date(access.paidUntil)}. SMS, risk checks and alerts are off until you pay.`
      : bn
        ? "এখনো কোনো প্যাকেজ চালু হয়নি। পেমেন্ট করলে SMS, রিস্ক চেক আর অ্যালার্ট চালু হবে।"
        : "No plan is active yet. Pay for a plan to turn on SMS, risk checks and alerts.";
  }
  return (
    <div className={`mb-4 flex flex-col gap-3 rounded-2xl border p-4 text-sm leading-6 sm:flex-row sm:items-center sm:justify-between ${tone}`} role="status">
      <p>{text}</p>
      {access.state !== "suspended" ? (
        <button type="button" className="glow-btn w-full shrink-0 sm:w-auto" onClick={onBilling}>
          {trial ? (bn ? "প্যাকেজ দেখুন" : "See plans") : bn ? "পেমেন্ট করুন" : "Pay now"}
        </button>
      ) : null}
    </div>
  );
}

export function BillingTab() {
  const { locale, taka, count, message } = useI18n();
  const date = (iso: string) => formatFullDate(iso, locale);
  const bn = locale === "bn";
  const [data, setData] = useState<BillingData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [planId, setPlanId] = useState("");
  const [months, setMonths] = useState(1);
  const [method, setMethod] = useState<"bkash" | "nagad">("bkash");
  const [trxId, setTrxId] = useState("");
  const [sender, setSender] = useState("");
  const [copied, setCopied] = useState("");
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; percentOff: number } | null>(null);
  const [promoError, setPromoError] = useState("");
  const [promoPending, setPromoPending] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await api<BillingData>("/api/dashboard/billing");
      setData(next);
      const paid = next.currentPlan && !next.currentPlan.isTrial ? next.currentPlan : null;
      const popular = next.plans.find((item) => item.isPopular)?.id ?? "";
      const nearLimit = next.usage.leadLimit !== null && next.usage.leadsUsed >= next.usage.leadLimit * 0.8;
      // Near the limit, suggest the next plan up rather than renewing the one that ran out.
      const upgrade = paid && nearLimit ? next.plans.find((item) => item.priceMonthly > paid.priceMonthly)?.id : undefined;
      setPlanId((current) => current || upgrade || paid?.id || popular || next.plans[0]?.id || "");
      if (!next.payment.bkashNumber && next.payment.nagadNumber) setMethod("nagad");
    } catch (err) {
      setError(err instanceof Error ? err.message : "লোড করা যায়নি।");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  if (!data) {
    return (
      <section className={`${panel} p-5`}>
        <p className="text-sm text-[#94A3B8]">{error ? message(error) : bn ? "লোড হচ্ছে…" : "Loading…"}</p>
      </section>
    );
  }

  const plan = data.plans.find((item) => item.id === planId) ?? null;
  const gross = (plan?.priceMonthly ?? 0) * (months >= 12 ? months - 2 : months);
  const discount = promo ? Math.min(gross, Math.round((gross * promo.percentOff) / 100)) : 0;
  const total = gross - discount;

  async function applyPromo() {
    setPromoError("");
    setPromoPending(true);
    try {
      const result = await api<{ code: string; percentOff: number }>("/api/dashboard/billing/promo", {
        method: "POST",
        body: JSON.stringify({ code: promoInput }),
      });
      setPromo({ code: result.code, percentOff: result.percentOff });
    } catch (err) {
      setPromo(null);
      setPromoError(err instanceof Error ? err.message : "প্রোমো কোডটি সঠিক নয় বা মেয়াদ শেষ।");
    } finally {
      setPromoPending(false);
    }
  }
  const number = method === "bkash" ? data.payment.bkashNumber : data.payment.nagadNumber;
  const anyNumber = Boolean(data.payment.bkashNumber || data.payment.nagadNumber);
  const stateLabel: Record<StoreAccessView["state"], string> = bn
    ? { active: "চালু", grace: "মেয়াদ শেষ, গ্রেস পিরিয়ড", locked: "বন্ধ", suspended: "সাময়িক বন্ধ" }
    : { active: "Active", grace: "Ended, grace period", locked: "Off", suspended: "On hold" };
  const stateTone: Record<StoreAccessView["state"], string> = {
    active: "bg-[#10B981]/15 text-[#34D399]",
    grace: "bg-[#F59E0B]/15 text-[#FCD34D]",
    locked: "bg-[#EF4444]/15 text-[#FCA5A5]",
    suspended: "bg-[#EF4444]/15 text-[#FCA5A5]",
  };

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setPending(true);
    try {
      await api("/api/dashboard/billing", {
        method: "POST",
        body: JSON.stringify({ planId, months, method, trxId, senderPhone: sender, promoCode: promo?.code ?? "" }),
      });
      setNotice(
        bn
          ? "পেমেন্ট জমা হয়েছে। যাচাই হলে মেয়াদ নিজে থেকেই বেড়ে যাবে।"
          : "Payment sent. Your plan extends as soon as it is verified.",
      );
      setTrxId("");
      setPromo(null);
      setPromoInput("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "পেমেন্ট জমা হয়নি।");
    } finally {
      setPending(false);
    }
  }

  async function copyNumber(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      window.setTimeout(() => setCopied(""), 1500);
    } catch {
      setCopied("");
    }
  }

  return (
    <div className="grid min-w-0 gap-4 [&>*]:min-w-0">
      <section className={`${panel} grid gap-4 p-5 sm:grid-cols-3`}>
        <div>
          <p className="text-xs text-[#94A3B8]">{bn ? "বর্তমান প্যাকেজ" : "Current plan"}</p>
          <p className="mt-1 text-lg font-semibold text-white">{data.currentPlan?.name ?? (bn ? "নেই" : "None")}</p>
          {data.currentPlan?.isTrial ? (
            <p className="text-sm text-[#94A3B8]">{bn ? `${count(data.trialDays)} দিন ফ্রি` : `${data.trialDays} days free`}</p>
          ) : data.currentPlan ? (
            <p className="font-numeric text-sm text-[#94A3B8]">
              {taka(data.currentPlan.priceMonthly)} / {bn ? "মাস" : "month"}
            </p>
          ) : null}
        </div>
        <div>
          <p className="text-xs text-[#94A3B8]">{bn ? "মেয়াদ" : "Paid until"}</p>
          <p className="mt-1 text-lg font-semibold text-white">{data.access.paidUntil ? date(data.access.paidUntil) : "—"}</p>
          {data.access.state === "active" && data.access.daysLeft !== null ? (
            <p className="text-sm text-[#94A3B8]">
              {bn ? `আর ${count(data.access.daysLeft)} দিন` : `${count(data.access.daysLeft)} days left`}
            </p>
          ) : null}
        </div>
        <div>
          <p className="text-xs text-[#94A3B8]">{bn ? "অবস্থা" : "Status"}</p>
          <span className={`mt-1.5 inline-flex min-h-7 items-center rounded-full px-3 text-sm font-semibold ${stateTone[data.access.state]}`}>
            {stateLabel[data.access.state]}
          </span>
        </div>
      </section>

      <UsageCard usage={data.usage} trial={Boolean(data.access.trial)} />

      <form className={`${panel} grid gap-4 p-5 sm:p-6`} onSubmit={(event) => void onSubmit(event)}>
        <div>
          <h2 className="text-lg font-semibold text-white">{bn ? "bKash / Nagad-এ পেমেন্ট" : "Pay with bKash / Nagad"}</h2>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
            {bn
              ? "নিচের নম্বরে Send Money করুন, তারপর TrxID দিয়ে জমা দিন। যাচাই হলে মেয়াদ নিজে থেকে বেড়ে যাবে।"
              : "Send Money to the number below, then submit the TrxID. Your plan extends once it is verified."}
          </p>
        </div>

        {data.plans.length === 0 || !anyNumber ? (
          <p className="text-sm leading-6 text-[#FCD34D]">
            {bn
              ? "অনলাইন পেমেন্ট এখনো চালু হয়নি। পেমেন্টের জন্য সাপোর্টে যোগাযোগ করুন।"
              : "Online payment isn't set up yet. Please contact support to pay."}
          </p>
        ) : (
          <>
            <div className="grid gap-5 pt-1 sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
              {data.plans.map((item) => (
                <label
                  key={item.id}
                  className={`relative flex cursor-pointer flex-col gap-1.5 rounded-2xl border p-4 ${planId === item.id ? "border-[#10B981] bg-[#10B981]/10" : "border-white/10 bg-white/[0.02]"}`}
                >
                  {item.isPopular ? (
                    <span className="absolute -top-2.5 left-4 inline-flex items-center gap-1 rounded-full bg-[#10B981] px-2.5 py-0.5 text-[11px] font-bold text-[#04130D]">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      {bn ? "সবচেয়ে জনপ্রিয়" : "Most popular"}
                    </span>
                  ) : null}
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-white">{item.name}</span>
                    <input type="radio" name="plan" className="accent-[#10B981]" checked={planId === item.id} onChange={() => setPlanId(item.id)} />
                  </span>
                  <span className="font-numeric text-sm text-white">
                    {taka(item.priceMonthly)} / {bn ? "মাস" : "month"}
                  </span>
                  <ul className="mt-1 grid gap-1 text-xs leading-5 text-[#CBD5E1]">
                    <li className="flex gap-1.5"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34D399]" aria-hidden="true" />{leadLimitText(item, bn)}</li>
                    <li className="flex gap-1.5"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34D399]" aria-hidden="true" />{courierLimitText(item, bn)}</li>
                    {FEATURE_ORDER.map((feature) => {
                      const on = item.features.includes(feature);
                      const Icon = on ? Check : Lock;
                      return (
                        <li key={feature} className={`flex gap-1.5 ${on ? "" : "text-[#64748B]"}`}>
                          <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${on ? "text-[#34D399]" : ""}`} aria-hidden="true" />
                          {bn ? FEATURE_LABELS[feature].bn : FEATURE_LABELS[feature].en}
                        </li>
                      );
                    })}
                  </ul>
                </label>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium text-white/80">
                {bn ? "কত মাসের জন্য" : "How many months"}
                <select className={darkField} value={months} onChange={(event) => setMonths(Number(event.target.value))}>
                  {[1, 2, 3, 6, 12].map((value) => (
                    <option key={value} value={value}>
                      {bn ? `${count(value)} মাস` : `${value} month${value > 1 ? "s" : ""}`}
                      {value === 12 ? (bn ? " (২ মাস ফ্রি)" : " (2 months free)") : ""}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid gap-1.5 text-sm font-medium text-white/80">
                {bn ? "মাধ্যম" : "Method"}
                <div className="flex gap-2">
                  {(["bkash", "nagad"] as const).map((item) => {
                    const available = item === "bkash" ? data.payment.bkashNumber : data.payment.nagadNumber;
                    if (!available) return null;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setMethod(item)}
                        className={`min-h-11 flex-1 rounded-xl border px-3 text-sm font-semibold ${method === item ? "border-[#10B981] bg-[#10B981]/15 text-white" : "border-white/10 text-[#94A3B8]"}`}
                        aria-pressed={method === item}
                      >
                        {item === "bkash" ? "bKash" : "Nagad"}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid gap-1.5 text-sm font-medium text-white/80">
              <label htmlFor="promo-code">{bn ? "প্রোমো কোড (থাকলে)" : "Promo code (if you have one)"}</label>
              <div className="flex gap-2">
                <input
                  id="promo-code"
                  className={`${darkField} flex-1 uppercase`}
                  value={promoInput}
                  onChange={(event) => {
                    setPromoInput(event.target.value.toUpperCase());
                    setPromo(null);
                    setPromoError("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      if (promoInput.trim()) void applyPromo();
                    }
                  }}
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="min-h-12 shrink-0 rounded-xl border border-white/10 bg-white/5 px-4 text-sm font-semibold text-white disabled:opacity-50"
                  disabled={!promoInput.trim() || promoPending || Boolean(promo)}
                  onClick={() => void applyPromo()}
                >
                  {promo ? (bn ? "যোগ হয়েছে" : "Applied") : promoPending ? "…" : bn ? "প্রয়োগ করুন" : "Apply"}
                </button>
              </div>
              {promo ? (
                <p className="text-sm text-[#34D399]">
                  {bn ? `${count(promo.percentOff)}% ছাড় যোগ হয়েছে।` : `${promo.percentOff}% off applied.`}
                </p>
              ) : null}
              {promoError ? <p className="text-sm text-[#FCA5A5]">{message(promoError)}</p> : null}
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              {discount > 0 ? (
                <p className="mb-1 text-sm text-[#94A3B8]">
                  <span className="line-through">{taka(gross)}</span>{" "}
                  <span className="text-[#34D399]">−{taka(discount)}</span>
                </p>
              ) : null}
              <p className="text-sm text-[#94A3B8]">
                {bn ? "পাঠাতে হবে" : "Amount to send"}:{" "}
                <span className="font-numeric text-lg font-semibold text-white">{taka(total)}</span>
              </p>
              {number ? (
                <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#94A3B8]">
                  {method === "bkash" ? "bKash" : "Nagad"} {bn ? "নম্বর (Send Money)" : "number (Send Money)"}:
                  <span className="font-numeric text-base font-semibold text-white">{number}</span>
                  <button type="button" onClick={() => void copyNumber(number)} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald">
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    {copied === number ? (bn ? "কপি হয়েছে" : "Copied") : bn ? "কপি" : "Copy"}
                  </button>
                </p>
              ) : null}
              {data.payment.instructions ? <p className="mt-2 whitespace-pre-line text-xs leading-5 text-[#94A3B8]">{data.payment.instructions}</p> : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium text-white/80">
                TrxID
                <input className={darkField} value={trxId} onChange={(event) => setTrxId(event.target.value.toUpperCase())} placeholder="8N7A6B5C4D" autoComplete="off" required />
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-white/80">
                {bn ? "যে নম্বর থেকে পাঠিয়েছেন" : "Number you sent from"}
                <input className={darkField} inputMode="tel" value={sender} onChange={(event) => setSender(event.target.value)} placeholder="01XXXXXXXXX" required />
              </label>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm leading-6" aria-live="polite">
                {notice ? <p className="text-[#34D399]">{notice}</p> : null}
                {error ? <p className="text-[#FCA5A5]">{message(error)}</p> : null}
              </div>
              <button type="submit" className="glow-btn w-full shrink-0 sm:w-auto" disabled={pending || !planId}>
                {pending ? (bn ? "জমা হচ্ছে…" : "Sending…") : bn ? "পেমেন্ট জমা দিন" : "Submit payment"}
              </button>
            </div>
          </>
        )}
      </form>

      <section className={`${panel} p-5`}>
        <h2 className="text-sm font-semibold text-white">{bn ? "পেমেন্টের ইতিহাস" : "Payment history"}</h2>
        {data.payments.length === 0 ? (
          <p className="mt-3 text-sm text-[#94A3B8]">{bn ? "এখনো কোনো পেমেন্ট নেই।" : "No payments yet."}</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {data.payments.map((item) => {
              const Icon = item.status === "approved" ? CheckCircle2 : item.status === "rejected" ? XCircle : Clock;
              const tone = item.status === "approved" ? "text-[#34D399]" : item.status === "rejected" ? "text-[#FCA5A5]" : "text-[#FCD34D]";
              const label =
                item.status === "approved"
                  ? bn ? "অনুমোদিত" : "Approved"
                  : item.status === "rejected"
                    ? bn ? "বাতিল" : "Rejected"
                    : bn ? "যাচাই বাকি" : "Waiting";
              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] p-3 text-sm">
                  <span className="min-w-0 text-white">
                    <span className="font-numeric font-semibold">{taka(item.amount)}</span>
                    <span className="text-[#94A3B8]">
                      {" "}· {item.planName ?? ""} · {bn ? `${count(item.months)} মাস` : `${item.months} mo`} · {item.method === "bkash" ? "bKash" : "Nagad"} ·{" "}
                      <span className="font-numeric">{item.trxId}</span> · {date(item.createdAt)}
                    </span>
                    {item.note ? <span className="block text-xs text-[#94A3B8]">{item.note}</span> : null}
                  </span>
                  <span className="flex items-center gap-3">
                    {item.status === "approved" ? (
                      <a className="text-xs font-semibold text-emerald underline underline-offset-2" href={`/dashboard/invoice/${item.id}`} target="_blank" rel="noreferrer">
                        {bn ? "ইনভয়েস" : "Invoice"}
                      </a>
                    ) : null}
                    <span className={`inline-flex items-center gap-1 font-semibold ${tone}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {label}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function Meter({ label, used, limit, note }: { label: string; used: number; limit: number | null; note: string }) {
  const { count } = useI18n();
  const pct = limit ? Math.min(100, Math.round((used / Math.max(limit, 1)) * 100)) : 0;
  const tone = limit === null ? "bg-[#10B981]" : pct >= 100 ? "bg-[#EF4444]" : pct >= 80 ? "bg-[#F59E0B]" : "bg-[#10B981]";
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-[#CBD5E1]">{label}</span>
        <span className="font-numeric font-semibold text-white">
          {count(used)}
          {limit !== null ? <span className="text-[#94A3B8]"> / {count(limit)}</span> : null}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.06]" aria-hidden="true">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${limit === null ? 100 : pct}%`, opacity: limit === null ? 0.35 : 1 }} />
      </div>
      <p className="mt-1.5 text-xs leading-5 text-[#94A3B8]">{note}</p>
    </div>
  );
}

function UsageCard({ usage, trial }: { usage: Usage; trial: boolean }) {
  const { locale } = useI18n();
  const bn = locale === "bn";
  const leadFull = usage.leadLimit !== null && usage.leadsUsed >= usage.leadLimit;
  const courierFull = usage.courierUsed >= usage.courierLimit;
  return (
    <section className={`${panel} grid gap-5 p-5`} aria-labelledby="usage-title">
      <div>
        <h2 id="usage-title" className="text-sm font-semibold text-white">{bn ? "ব্যবহার" : "Usage"}</h2>
        <p className="mt-1 text-xs leading-5 text-[#94A3B8]">
          {trial
            ? bn ? "ট্রায়ালে সব ফিচার চালু, তবে সীমা কম।" : "Every feature is on in the trial, with lower limits."
            : bn ? "সীমা প্রতি মাসের ১ তারিখে নতুন করে শুরু হয়।" : "Limits reset on the 1st of every month."}
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Meter
          label={usage.period === "trial" ? (bn ? "ট্রায়ালের লিড" : "Trial leads") : bn ? "এই মাসের লিড" : "Leads this month"}
          used={usage.leadsUsed}
          limit={usage.leadLimit}
          note={
            leadFull
              ? bn ? "সীমা শেষ। নতুন লিড জমা হচ্ছে, তবে তাদের SMS যাবে না। আপগ্রেড করলেই আবার যাবে।" : "Limit reached. New leads are saved but get no SMS until you upgrade."
              : usage.leadLimit === null ? (bn ? "আনলিমিটেড" : "Unlimited") : bn ? "সীমার মধ্যের লিডে SMS ও ফলো-আপ যায়।" : "Leads within the limit get SMS and follow-ups."
          }
        />
        <Meter
          label={bn ? "আজকের কুরিয়ার চেক" : "Courier checks today"}
          used={Math.min(usage.courierUsed, usage.courierLimit)}
          limit={usage.courierLimit}
          note={
            courierFull
              ? bn ? "আজকের চেক শেষ, কাল আবার শুরু হবে। বেশি চেকের জন্য আপগ্রেড করুন।" : "Today's checks are used up; they reset tomorrow. Upgrade for more."
              : bn ? "প্রতিদিন রাত ১২টায় নতুন করে শুরু হয়।" : "Resets every midnight."
          }
        />
      </div>
      <ul className="flex flex-wrap gap-2 text-xs">
        {FEATURE_ORDER.map((feature) => {
          const on = usage.features.includes(feature);
          return (
            <li
              key={feature}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 ${on ? "border-[#10B981]/30 text-[#A7F3D0]" : "border-white/10 text-[#64748B]"}`}
            >
              {on ? <Check className="h-3 w-3" aria-hidden="true" /> : <Lock className="h-3 w-3" aria-hidden="true" />}
              {bn ? FEATURE_LABELS[feature].bn : FEATURE_LABELS[feature].en}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
