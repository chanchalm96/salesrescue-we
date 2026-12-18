"use client";

import { LogoMark } from "@/components/logo";
import { SampleBadge } from "@/components/sample-badge";
import { roiReports, type ReportId } from "@/lib/content";
import { formatCount, formatTaka } from "@/lib/format";
import { useT } from "@/lib/site-prefs";
import { useState } from "react";

const periods: ReportId[] = ["week", "month"];

export function TelegramPanel() {
  const [period, setPeriod] = useState<ReportId>("week");
  const report = roiReports[period];
  const t = useT();

  const rows = [
    { label: t("অসম্পূর্ণ অর্ডার ক্যাপচার", "Abandoned orders captured"), value: formatCount(report.incomplete) },
    {
      label: t("উদ্ধারকৃত অর্ডার", "Orders recovered"),
      value: `${formatCount(report.rescuedCount)} · ${formatTaka(report.rescuedAmount)}`,
    },
    { label: t("ফেক / ডুপ্লিকেট ব্লক", "Fake / duplicate blocked"), value: formatCount(report.blocked) },
    { label: t("বাঁচানো রিটার্ন শিপিং", "Return shipping saved"), value: formatTaka(report.shippingSaved) },
    { label: t("নেট ROI", "Net ROI"), value: formatTaka(report.net) },
  ];

  return (
    <div className="bg-[#0E1621] p-3 sm:p-5">
      <article className="overflow-hidden rounded-2xl border border-[#223246]" aria-live="polite">
        <header className="flex items-center gap-3 bg-[#17212B] px-3 py-3 sm:px-4">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0A1F17]">
            <LogoMark tone="light" className="h-6 w-6" />
            <span className="sr-only">SalesRescue</span>
            <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white ring-2 ring-[#17212B]">
              <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
                <circle cx="6" cy="6" r="6" fill="#229ED9" />
                <path d="M3.2 6.1 5.1 8l3.7-4" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            </span>
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">SalesRescue Bot</p>
            <p className="text-[13px] text-[#8BA0B5]">bot · {t("স্যাম্পল চ্যাট", "sample chat")}</p>
          </div>
          <SampleBadge tone="dark" className="ml-auto" />
        </header>

        <div className="tg-pattern px-3 py-4 sm:px-4">
          <div className="max-w-lg rounded-2xl rounded-tl-md bg-[#182533] px-3.5 py-3 text-[#E7EEF5] shadow-[0_8px_24px_rgba(0,0,0,0.25)]">
            <p className="text-sm font-semibold text-[#6AB2F5]">SalesRescue Bot</p>
            <p className="mt-1 text-sm font-semibold">{t(report.heading, report.headingEn)}</p>
            <dl className="mt-2">
              {rows.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-3 border-t border-white/8 py-2 first:border-t-0">
                  <dt className="min-w-0 text-sm leading-6 text-[#C5D4E2]">{row.label}</dt>
                  <dd className="shrink-0 text-right font-numeric text-sm font-semibold tabular-nums text-white">{row.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-[13px] leading-5 text-[#8BA0B5]">
              {t(
                "নেট ROI = উদ্ধারকৃত সেলস + বাঁচানো রিটার্ন খরচ। এটি ডেমো অঙ্ক, আসল মার্জিন নয়।",
                "Net ROI = recovered sales + return costs saved. Demo figures, not real margin.",
              )}
            </p>
            <p className="mt-1 text-right font-numeric text-xs tabular-nums text-[#7D91A4]">09:41</p>
          </div>

          <div className="mt-2 grid max-w-lg grid-cols-1 gap-1 sm:grid-cols-2" role="group" aria-label={t("রিপোর্টের সময়", "Report period")}>
            {periods.map((id) => {
              const active = period === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  className={`min-h-11 rounded-lg px-3 text-sm font-semibold ${active ? "bg-[#229ED9] text-white" : "bg-[#182533] text-[#6AB2F5]"}`}
                  onClick={() => setPeriod(id)}
                >
                  {t(roiReports[id].toggle, roiReports[id].toggleEn)}
                </button>
              );
            })}
          </div>
        </div>
      </article>
    </div>
  );
}
