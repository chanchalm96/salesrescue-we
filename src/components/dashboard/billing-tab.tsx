"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { formatFullDate } from "@/lib/locale-format";
import type { StoreAccessView } from "@/lib/view-types";
import { CheckCircle2, Clock, Copy, XCircle } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Plan = { id: string; name: string; priceMonthly: number; description: string | null };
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
  currentPlan: Plan | null;
  plans: Plan[];
  payment: { bkashNumber: string; nagadNumber: string; instructions: string };
  payments: Payment[];
};

export function AccessBanner({ access, onBilling }: { access: StoreAccessView; onBilling: () => void }) {
  const { locale, count } = useI18n();
  const date = (iso: string) => formatFullDate(iso, locale);
  const bn = locale === "bn";
  if (access.state === "active" && (access.daysLeft ?? 99) > 5) return null;
  const tone =
    access.state === "active"
      ? "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FCD34D]"
      : "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]";
  let text = "";
  if (access.state === "active") {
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
          {bn ? "পেমেন্ট করুন" : "Pay now"}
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

  const load = useCallback(async () => {
    try {
      const next = await api<BillingData>("/api/dashboard/billing");
      setData(next);
      setPlanId((current) => current || next.currentPlan?.id || next.plans[0]?.id || "");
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
  const total = (plan?.priceMonthly ?? 0) * months;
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
        body: JSON.stringify({ planId, months, method, trxId, senderPhone: sender }),
      });
      setNotice(
        bn
          ? "পেমেন্ট জমা হয়েছে। যাচাই হলে মেয়াদ নিজে থেকেই বেড়ে যাবে।"
          : "Payment sent. Your plan extends as soon as it is verified.",
      );
      setTrxId("");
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
          {data.currentPlan ? (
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
            <div className="grid gap-2 sm:grid-cols-2">
              {data.plans.map((item) => (
                <label
                  key={item.id}
                  className={`flex cursor-pointer flex-col gap-1 rounded-2xl border p-4 ${planId === item.id ? "border-[#10B981] bg-[#10B981]/10" : "border-white/10 bg-white/[0.02]"}`}
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-white">{item.name}</span>
                    <input type="radio" name="plan" className="accent-[#10B981]" checked={planId === item.id} onChange={() => setPlanId(item.id)} />
                  </span>
                  <span className="font-numeric text-sm text-white">
                    {taka(item.priceMonthly)} / {bn ? "মাস" : "month"}
                  </span>
                  {item.description ? <span className="text-xs leading-5 text-[#94A3B8]">{item.description}</span> : null}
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

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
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
                  <span className={`inline-flex items-center gap-1 font-semibold ${tone}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {label}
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
