"use client";

import { api } from "@/lib/api-client";
import type { CourierSummary, FraudReport } from "@/lib/courier";
import { formatPhone } from "@/lib/format";
import { normalizeBdPhone } from "@/lib/phone";
import { FormEvent, useState } from "react";

type FraudResult = {
  phone: string;
  summary: CourierSummary;
  reports: FraudReport[];
  cached: boolean;
  remainingChecks: number;
};

function ratioTone(summary: CourierSummary): { value: string; word: string; className: string } {
  if (summary.totalOrders === 0 || summary.successRatio === null) {
    return {
      value: "নেই",
      word: "কোনো কুরিয়ার হিস্ট্রি নেই",
      className: "border-white/15 bg-white/10 text-ivory",
    };
  }
  if (summary.successRatio >= 80) {
    return {
      value: `${summary.successRatio}%`,
      word: "ভালো",
      className: "border-[#10B981]/40 bg-[#10B981]/15 text-[#34D399]",
    };
  }
  if (summary.successRatio >= 60) {
    return {
      value: `${summary.successRatio}%`,
      word: "মাঝারি",
      className: "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FBBF24]",
    };
  }
  return {
    value: `${summary.successRatio}%`,
    word: "ঝুঁকিপূর্ণ",
    className: "border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FCA5A5]",
  };
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("bn-BD", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function FraudChecker() {
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<FraudResult | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeBdPhone(phone);
    if (!normalized.ok) {
      setResult(null);
      setError("সঠিক বাংলাদেশি মোবাইল নম্বর দিন।");
      return;
    }
    setPending(true);
    setError("");
    setResult(null);
    try {
      const data = await api<FraudResult>("/api/public/fraud-check", {
        method: "POST",
        body: JSON.stringify({ phone: normalized.phone }),
      });
      setResult(data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "চেক করা যায়নি।");
    } finally {
      setPending(false);
    }
  }

  const tone = result ? ratioTone(result.summary) : null;
  const breakdown = result ? Object.entries(result.summary.providerBreakdown) : [];

  return (
    <div className="grid gap-4">
      <form className="grid gap-3" onSubmit={onSubmit}>
        <label className="grid gap-1.5 text-sm font-medium text-ivory/90">
          মোবাইল নম্বর
          <input
            className="min-h-12 w-full rounded-xl border border-white/15 bg-white/8 px-3 text-base text-white outline-none transition placeholder:text-white/35 focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/30"
            inputMode="tel"
            autoComplete="tel"
            placeholder="017XXXXXXXX"
            value={phone}
            required
            disabled={pending}
            onChange={(event) => setPhone(event.target.value)}
          />
        </label>
        <button className="glow-btn w-full disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto" type="submit" disabled={pending}>
          {pending ? "চেক হচ্ছে…" : "ফ্রড চেক করুন"}
        </button>
      </form>

      {error ? (
        <p role="alert" className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
          {error}
        </p>
      ) : null}

      {result && tone ? (
        <div className="grid gap-3" aria-live="polite">
          <p className="w-fit rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-ivory">
            আজ আরও {result.remainingChecks}টি ফ্রি চেক বাকি
          </p>
          <div className={`rounded-2xl border px-4 py-4 ${tone.className}`}>
            <p className="text-sm font-medium">ডেলিভারি সাকসেস রেশিও</p>
            <p className="mt-1 font-numeric text-4xl font-semibold tabular-nums">{tone.value}</p>
            <p className="mt-1 text-sm">{tone.word}</p>
            <p className="mt-2 text-xs text-current/80">{formatPhone(result.phone)}</p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {(
              [
                ["মোট পার্সেল", result.summary.totalOrders],
                ["ডেলিভার্ড", result.summary.deliveredOrders],
                ["বাতিল", result.summary.cancelledOrders],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-white/6 px-2 py-3">
                <p className="font-numeric text-xl font-semibold tabular-nums text-white">{value}</p>
                <p className="mt-1 text-xs text-ivory/70">{label}</p>
              </div>
            ))}
          </div>
          {result.cached ? <p className="text-xs leading-5 text-ivory/60">এই ফল গত ২৪ ঘণ্টার সেভ করা চেক।</p> : null}
          {breakdown.length > 0 ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {breakdown.map(([key, stat]) => (
                <li key={key} className="rounded-2xl border border-white/10 bg-[#041510] px-3 py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-white">{stat.name?.trim() || key}</p>
                    <p className="font-numeric text-sm font-semibold tabular-nums text-ivory">
                      {stat.ratio === null ? "নেই" : `${stat.ratio}%`}
                    </p>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-ivory/65">
                    মোট {stat.total} · ডেলিভার্ড {stat.delivered} · বাতিল {stat.cancelled}
                  </p>
                </li>
              ))}
            </ul>
          ) : null}
          {result.reports.length > 0 ? (
            <section className="rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3">
              <h3 className="text-sm font-semibold text-[#FCA5A5]">মার্চেন্ট ফ্রড রিপোর্ট ({result.reports.length})</h3>
              <ul className="mt-2 grid gap-2">
                {result.reports.map((report, index) => (
                  <li key={report.id || `${report.name}-${index}`} className="text-sm leading-6 text-ivory/85">
                    <span className="font-semibold text-white">{report.name || "অজানা নাম"}</span>
                    {report.courierName ? <span className="text-ivory/70"> · {report.courierName}</span> : null}
                    {report.details ? <span className="block text-ivory/75">{report.details}</span> : null}
                    {report.createdAt ? <span className="block text-xs text-ivory/55">{formatWhen(report.createdAt)}</span> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}

      <p className="text-sm leading-7 text-ivory/80">
        অর্ডার কনফার্ম করার আগেই এমন রিস্কি কাস্টমার অটো আটকাতে চান?{" "}
        <a href="/signup" className="font-semibold text-[#34D399]">
          ফ্রি অ্যাকাউন্ট খুলুন
        </a>
      </p>
    </div>
  );
}

export function FraudCheckSection() {
  return (
    <section id="fraud-check" aria-labelledby="fraud-check-title" className="hero-shell px-4 pb-32 pt-16 text-ivory sm:px-6 sm:py-24">
      <div className="mx-auto grid w-full max-w-6xl items-start gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div>
          <p className="text-sm font-semibold text-[#34D399]">ফ্রি ফ্রড চেকার</p>
          <h2 id="fraud-check-title" className="mt-2 text-[1.7rem] font-semibold leading-snug tracking-tight text-balance text-white sm:text-4xl">
            অর্ডার নেওয়ার আগে নম্বর চেক করুন
          </h2>
          <p className="mt-4 max-w-xl text-base leading-8 text-ivory/75">
            লগইন লাগে না। ০১৩ থেকে ০১৯ দিয়ে শুরু ১১ সংখ্যার নম্বর দিন। দিনে ৫টি ফ্রি চেক। পার্সেল না থাকলে রেশিও বানানো হয় না।
          </p>
          <a href="/fraud-check" className="mt-4 inline-flex font-semibold text-[#34D399]">
            পুরো পেজে খুলুন
          </a>
        </div>
        <div className="rounded-[1.4rem] border border-white/12 bg-[#07231A]/80 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-5">
          <FraudChecker />
        </div>
      </div>
    </section>
  );
}
