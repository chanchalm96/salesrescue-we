"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { useEffect, useState } from "react";
import { panel } from "@/components/dashboard/theme";
import type { DailyActivityPoint, Funnel30d, LossBreakdown, OverviewStats, PeakHours, SessionStore, StoreHealth } from "@/lib/view-types";
import { weekdayIndex } from "@/lib/overview-series";

export type OverviewPayload = {
  courierLive: boolean;
  avgReturnCost: number;
  estimatedReturnCostSaved: number;
  week: OverviewStats;
  all: OverviewStats;
  value30d?: { recoveredValue: number; recovered: number; returnSaved: number; highRisk: number; planPrice: number };
  dailyActivity: DailyActivityPoint[];
  funnel30d: Funnel30d;
  peakHours: PeakHours;
  loss?: LossBreakdown | null;
  lossLocked?: boolean;
  usage?: { leadsUsed: number; leadLimit: number | null; period: "trial" | "month" };
  health: StoreHealth;
  setup?: { key: SetupKey; done: boolean }[];
};

type SetupKey = "orders" | "sms" | "booking" | "advance" | "alerts";
type NavTab = "leads" | "connections" | "settings" | "billing";
type NavFocus = "cod" | "telegram" | "sms";

export function OverviewTab({
  store,
  data,
  error,
  onNavigate,
}: {
  store: SessionStore;
  data: OverviewPayload | null;
  error: string;
  onNavigate: (tab: NavTab, focus?: NavFocus) => void;
}) {
  const { t, count, taka, percent, index, date, digits } = useI18n();
  const copy = t.overview;

  if (error) {
    return (
      <section className={`${panel} p-5`}>
        <p className="text-sm leading-6 text-[#FCA5A5]">{error}</p>
      </section>
    );
  }
  if (!data) {
    return (
      <div className="grid gap-4" aria-busy="true">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {["01", "02", "03", "04"].map((item) => (
            <div key={item} className="sr-skeleton h-36 animate-pulse rounded-[1.25rem] bg-[#101614]" />
          ))}
        </div>
        <p className="text-sm text-[#94A3B8]">{copy.loading}</p>
      </div>
    );
  }

  const activityMax = Math.max(1, ...data.dailyActivity.map((point) => point.count));
  const activityEmpty = data.dailyActivity.every((point) => point.count === 0);
  const heatMax = Math.max(0, ...data.peakHours.grid.flat());
  const funnelRows = [
    { key: "totalLeads", label: copy.funnelTotal },
    { key: "contactedOrSms", label: copy.funnelContact },
    { key: "recovered", label: copy.funnelRecovered },
    { key: "ordered", label: copy.funnelOrdered },
  ] as const;

  return (
    <div className="grid min-w-0 gap-4 [&>*]:min-w-0">
      {data.setup ? <SetupChecklist steps={data.setup} storeId={store.id} onNavigate={onNavigate} /> : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi index={index(1)} label={copy.incomplete} value={count(data.all.incomplete)} hot={data.all.incomplete > 0} tone="coral" note={copy.incompleteNote} />
        <Kpi index={index(2)} label={copy.recovered} value={taka(data.week.recoveredValue)} tone="emerald" note={copy.recoveredNote} />
        <Kpi index={index(3)} label={copy.risk} value={count(data.week.highRisk)} hot={data.week.highRisk > 0} tone="alert" note={copy.riskNote} />
        <Kpi
          index={index(4)}
          label={copy.savings}
          value={taka(data.estimatedReturnCostSaved)}
          tone="amber"
          note={copy.savingsNote(count(data.week.highRisk), taka(data.avgReturnCost))}
        />
      </section>

      {data.value30d ? <ValueCard value={data.value30d} /> : null}

      <p className="px-1 text-xs leading-5 text-[#94A3B8]">{copy.totals(count(data.all.leads), taka(data.all.recoveredValue))}</p>

      {data.usage ? <LeadLimitNotice usage={data.usage} onUpgrade={() => onNavigate("billing")} /> : null}

      {data.loss ? <LossCard loss={data.loss} onLeads={() => onNavigate("leads")} onSettings={() => onNavigate("settings", "cod")} /> : null}
      {data.lossLocked ? <LockedLossTeaser onUpgrade={() => onNavigate("billing")} /> : null}

      <section className={`${panel} p-4 sm:p-5`}>
        <h2 className="text-sm font-semibold text-white">{copy.health}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <HealthPill ok={data.health.partialCodEnabled} label={copy.cod} />
          <HealthPill ok label={copy.facebook} />
          <HealthPill ok={data.health.courierLive} label={copy.courier} />
          <HealthPill ok={data.health.smsConfigured} label={copy.sms} />
          <HealthPill ok={data.health.telegramConfigured} label={copy.telegram} />
          <HealthPill ok={data.health.paymentNumberSet} label={copy.payment} />
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-12 [&>*]:min-w-0">
        <div className={`${panel} p-4 sm:p-5 lg:col-span-8`}>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-base font-semibold text-white">{copy.activity}</h2>
            <p className="text-xs text-[#94A3B8]">{copy.activityHint}</p>
          </div>
          <div className="mt-5 grid grid-cols-7 items-end gap-2" aria-label={copy.activityAria}>
            {data.dailyActivity.map((point) => {
              const height = point.count === 0 ? 6 : Math.max(12, Math.round((point.count / activityMax) * 128));
              const day = t.weekdays[weekdayIndex(point.date)] ?? point.label;
              const when = date(point.date);
              const total = count(point.count);
              return (
                <div key={point.date} className="flex min-w-0 flex-col items-center gap-2">
                  <span className={`font-numeric text-xs font-semibold tabular-nums ${point.isToday ? "text-[#34D399]" : "text-white/70"}`}>{total}</span>
                  <div
                    className={`w-full max-w-10 rounded-t-lg ${point.count === 0 ? "bg-white/10" : point.isToday ? "bg-[#10B981] shadow-[0_0_18px_rgba(16,185,129,0.55)]" : "bg-[#10B981]/35"}`}
                    style={{ height }}
                    role="img"
                    aria-label={copy.barTip(day, when, total)}
                    title={copy.barTip(day, when, total)}
                  />
                  <span className={`text-[11px] font-medium ${point.isToday ? "text-[#34D399]" : "text-[#94A3B8]"}`}>{day}</span>
                </div>
              );
            })}
          </div>
          {activityEmpty ? (
            <p className="mt-4 text-sm leading-6 text-[#94A3B8]">
              {copy.activityEmpty}{" "}
              <button type="button" className="font-semibold text-[#34D399]" onClick={() => onNavigate("connections")}>
                {t.connectionHub}
              </button>
            </p>
          ) : null}
        </div>

        <div className={`${panel} flex flex-col p-4 sm:p-5 lg:col-span-4`}>
          <h2 className="text-base font-semibold text-white">{copy.guard}</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <GuardRow label={copy.guardCod} value={data.health.partialCodEnabled ? copy.on : copy.off} ok={data.health.partialCodEnabled} />
            <GuardRow label={copy.guardCourier} value={data.health.courierLive ? copy.live : copy.unverified} ok={data.health.courierLive} />
            <GuardRow label={copy.guardSms} value={data.health.smsConfigured ? copy.set : copy.notSet} ok={data.health.smsConfigured} />
            <GuardRow label={copy.guardTelegram} value={data.health.telegramConfigured ? copy.set : copy.notSet} ok={data.health.telegramConfigured} />
          </dl>
          {!store.courierLive ? <p className="mt-3 text-xs leading-5 text-[#94A3B8]">{copy.guardNote}</p> : null}
          <button type="button" className="glow-btn mt-auto w-full" onClick={() => onNavigate("settings")}>
            {copy.guardCta}
          </button>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-12 [&>*]:min-w-0">
        <div className={`${panel} p-4 sm:p-5 lg:col-span-7`}>
          <h2 className="text-base font-semibold text-white">{copy.funnel}</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">{copy.last30}</p>
          <ul className="mt-4 grid gap-3">
            {funnelRows.map((row) => {
              const value = data.funnel30d[row.key];
              const width = data.funnel30d.totalLeads > 0 ? Math.min(100, Math.round((value / data.funnel30d.totalLeads) * 100)) : 0;
              return (
                <li key={row.key}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-[#94A3B8]">{row.label}</span>
                    <span className="font-numeric font-semibold tabular-nums text-white">
                      {count(value)} <span className="text-xs font-medium text-[#94A3B8]">{percent(width)}</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/5" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={width} aria-label={row.label}>
                    <div className="h-full rounded-full bg-[#10B981]" style={{ width: `${width}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-[#94A3B8]">
            {copy.blocked} <span className="font-numeric font-semibold text-white">{count(data.funnel30d.blocked)}</span>
          </p>
        </div>

        <div className={`${panel} p-4 sm:p-5 lg:col-span-5`}>
          <h2 className="text-base font-semibold text-white">{copy.heat}</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">{copy.heatHint}</p>
          <div className="mt-4 overflow-x-auto">
            <div className="min-w-[18rem]">
              <div className="grid grid-cols-[2.4rem_repeat(6,minmax(0,1fr))] gap-1">
                <span />
                {data.peakHours.buckets.map((bucket) => (
                  <span key={bucket} className="text-center font-numeric text-[10px] text-[#94A3B8]">
                    {digits(bucket)}
                  </span>
                ))}
                {data.peakHours.days.map((day, dayIndex) => (
                  <HeatRow
                    key={day}
                    day={t.weekdays[dayIndex] ?? day}
                    buckets={data.peakHours.buckets}
                    counts={data.peakHours.grid[dayIndex] ?? []}
                    max={heatMax}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[#94A3B8]">
            <HeatLegend className="bg-white/[0.04]" label={copy.heatNone} />
            <HeatLegend className="bg-[#10B981]/25" label={copy.heatLow} />
            <HeatLegend className="bg-[#F59E0B]/80" label={copy.heatMid} />
            <HeatLegend className="bg-[#10B981]" label={copy.heatHigh} />
          </div>
          {heatMax === 0 ? <p className="mt-3 text-xs leading-5 text-[#94A3B8]">{copy.heatEmpty}</p> : null}
        </div>
      </section>

      {data.all.leads === 0 ? (
        <section className={`${panel} p-4 sm:p-5`}>
          <h2 className="text-sm font-semibold text-white">{copy.setupTitle}</h2>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{copy.setupBody}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="rounded-full border border-white/10 px-3 py-2 text-sm font-semibold text-[#34D399]" onClick={() => onNavigate("connections")}>
              {copy.setup1}
            </button>
            <button type="button" className="rounded-full border border-white/10 px-3 py-2 text-sm font-semibold text-[#34D399]" onClick={() => onNavigate("settings", "cod")}>
              {copy.setup2}
            </button>
            <button type="button" className="rounded-full border border-white/10 px-3 py-2 text-sm font-semibold text-[#34D399]" onClick={() => onNavigate("settings", "telegram")}>
              {copy.setup3}
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Kpi({
  index,
  label,
  value,
  note,
  tone,
  hot = false,
}: {
  index: string;
  label: string;
  value: string;
  note: string;
  tone: "coral" | "emerald" | "alert" | "amber";
  hot?: boolean;
}) {
  const valueColor =
    tone === "coral" && hot ? "text-[#F97316]" : tone === "alert" && hot ? "text-[#EF4444]" : tone === "amber" ? "text-[#FBBF24]" : "text-white";
  const noteColor =
    tone === "coral" && hot ? "text-[#F97316]" : tone === "alert" && hot ? "text-[#FCA5A5]" : tone === "emerald" ? "text-[#34D399]" : tone === "amber" ? "text-[#FBBF24]" : "text-[#94A3B8]";
  return (
    <article className={`${panel} relative p-4 sm:p-5`}>
      <span className="absolute top-4 right-4 font-numeric text-xs font-semibold text-white/25">{index}</span>
      <h2 className="pr-8 text-sm font-medium text-[#94A3B8]">{label}</h2>
      <p className={`mt-3 font-numeric text-4xl font-bold tracking-tight tabular-nums sm:text-5xl ${valueColor}`}>{value}</p>
      <p className={`mt-2 text-xs leading-5 ${noteColor}`}>{note}</p>
    </article>
  );
}

function HealthPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-semibold ${
        ok ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#34D399]" : "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FBBF24]"
      }`}
    >
      {ok ? "✓ " : ""}
      {label}
    </span>
  );
}

function GuardRow({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-2">
      <dt className="text-[#94A3B8]">{label}</dt>
      <dd className={`font-semibold ${ok ? "text-[#34D399]" : "text-[#FBBF24]"}`}>{value}</dd>
    </div>
  );
}

function HeatLegend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-3.5 w-3.5 rounded ${className}`} aria-hidden="true" />
      {label}
    </span>
  );
}

function HeatRow({ day, buckets, counts, max }: { day: string; buckets: string[]; counts: number[]; max: number }) {
  const { t, count, digits } = useI18n();
  return (
    <>
      <span className="self-center text-[11px] text-[#94A3B8]">{day}</span>
      {Array.from({ length: 6 }, (_, index) => {
        const value = counts[index] ?? 0;
        const slot = digits(buckets[index] ?? "");
        return (
          <span
            key={`${day}-${slot}`}
            title={t.overview.heatTip(day, slot, count(value))}
            className={`flex h-7 items-center justify-center rounded-md font-numeric text-[10px] tabular-nums ${heatClass(value, max)}`}
          >
            {value > 0 ? count(value) : ""}
          </span>
        );
      })}
    </>
  );
}

function heatClass(count: number, max: number): string {
  if (count <= 0 || max <= 0) return "bg-white/[0.04] text-transparent";
  const ratio = count / max;
  if (ratio > 0.75) return "bg-[#10B981] text-[#041510]";
  if (ratio > 0.45) return "bg-[#10B981]/70 text-white";
  if (ratio > 0.2) return "bg-[#F59E0B]/80 text-[#1C1406]";
  return "bg-[#10B981]/25 text-[#D1FAE5]";
}

function LossCard({ loss, onLeads, onSettings }: { loss: LossBreakdown; onLeads: () => void; onSettings: () => void }) {
  const { locale, count, taka } = useI18n();
  const bn = locale === "bn";
  const marked = loss.fakeCount ?? 0;
  const fakeCount = loss.duplicateCount + loss.blockedCount + marked;
  const rows = [
    {
      key: "abandoned",
      color: "bg-[#FB7185]",
      label: bn ? "অসম্পূর্ণ চেকআউট" : "Unfinished checkouts",
      amount: loss.abandonedValue,
      detail: bn
        ? `${count(loss.abandonedCount)}টা অর্ডার শেষ হয়নি${loss.abandonedUnpriced > 0 ? `, এর মধ্যে ${count(loss.abandonedUnpriced)}টার দাম জানা নেই` : ""}`
        : `${count(loss.abandonedCount)} ${loss.abandonedCount === 1 ? "order" : "orders"} not finished${loss.abandonedUnpriced > 0 ? `, ${count(loss.abandonedUnpriced)} without a known price` : ""}`,
      action: { label: bn ? "লিড দেখুন" : "See leads", onClick: onLeads },
    },
    {
      key: "fake",
      color: "bg-[#F59E0B]",
      label: bn ? "ফেক / ডুপ্লিকেট অর্ডার" : "Fake / duplicate orders",
      amount: fakeCount * loss.avgReturnCost,
      detail: bn
        ? `${count(loss.blockedCount)}টা ব্লক, ${count(loss.duplicateCount)}টা ডুপ্লিকেট${marked ? `, ${count(marked)}টা আপনি ফেক চিহ্নিত করেছেন` : ""} · প্রতি রিটার্নে ${taka(loss.avgReturnCost)}`
        : `${count(loss.blockedCount)} blocked, ${count(loss.duplicateCount)} duplicate${marked ? `, ${marked} marked fake by you` : ""} · ${taka(loss.avgReturnCost)} per return`,
      action: null,
    },
    {
      key: "risk",
      color: "bg-[#A78BFA]",
      label: bn ? "হাই-রিস্ক ফুল COD" : "High-risk full COD",
      amount: loss.highRiskCodCount * loss.avgReturnCost,
      detail: bn
        ? `${count(loss.highRiskCodCount)}টা ঝুঁকিপূর্ণ অর্ডার অগ্রিম ছাড়াই গেছে`
        : `${count(loss.highRiskCodCount)} risky orders went out without an advance`,
      action: loss.highRiskCodCount > 0 ? { label: bn ? "আংশিক COD চালু করুন" : "Turn on partial COD", onClick: onSettings } : null,
    },
  ];
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const max = Math.max(1, ...rows.map((row) => row.amount));

  return (
    <section className={`${panel} p-4 sm:p-5`} aria-labelledby="loss-title">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="loss-title" className="text-sm font-semibold text-white">
            {bn ? "টাকা কোথায় হারাচ্ছেন" : "Where you're losing money"}
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">{bn ? "গত ৩০ দিন · আনুমানিক হিসাব" : "Last 30 days · estimate"}</p>
        </div>
        <p className="font-numeric text-2xl font-semibold text-white">{taka(total)}</p>
      </div>
      {total === 0 ? (
        <p className="mt-4 text-sm leading-6 text-[#94A3B8]">
          {bn
            ? "গত ৩০ দিনে হারানোর মতো কিছু পাওয়া যায়নি। স্নিপেট বসানো থাকলে লিড এলেই এখানে হিসাব দেখাবে।"
            : "Nothing lost in the last 30 days. Once the snippet sends leads, the breakdown shows here."}
        </p>
      ) : (
        <ul className="mt-4 grid gap-4">
          {rows.map((row) => (
            <li key={row.key} className="grid gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex items-center gap-2 text-sm text-white">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${row.color}`} aria-hidden="true" />
                  {row.label}
                </span>
                <span className="font-numeric text-sm font-semibold text-white">{taka(row.amount)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                <div className={`h-full rounded-full ${row.color}`} style={{ width: `${Math.round((row.amount / max) * 100)}%` }} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs leading-5 text-[#94A3B8]">{row.detail}</p>
                {row.action ? (
                  <button type="button" onClick={row.action.onClick} className="text-xs font-semibold text-emerald hover:underline">
                    {row.action.label}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {loss.recoveredValue > 0 ? (
        <p className="mt-4 border-t border-white/[0.06] pt-3 text-xs text-[#94A3B8]">
          {bn ? "এই সময়ে ফেরত আনা হয়েছে: " : "Recovered in this period: "}
          <span className="font-numeric font-semibold text-emerald">{taka(loss.recoveredValue)}</span>
        </p>
      ) : null}
    </section>
  );
}

function LeadLimitNotice({
  usage,
  onUpgrade,
}: {
  usage: { leadsUsed: number; leadLimit: number | null; period: "trial" | "month" };
  onUpgrade: () => void;
}) {
  const { locale, count } = useI18n();
  const bn = locale === "bn";
  if (usage.leadLimit === null || usage.leadsUsed < usage.leadLimit * 0.8) return null;
  const full = usage.leadsUsed >= usage.leadLimit;
  const where = usage.period === "trial" ? (bn ? "ট্রায়ালের" : "trial") : bn ? "এই মাসের" : "this month's";
  const text = full
    ? bn
      ? `${where} ${count(usage.leadLimit)}টি লিডের সীমা শেষ। নতুন লিড জমা হচ্ছে, কিন্তু তাদের কাছে SMS যাচ্ছে না, তাই অর্ডার হারানোর ঝুঁকি আছে।`
      : `You've used all ${usage.leadLimit} of ${where} leads. New leads are saved but get no SMS, so orders may slip away.`
    : bn
      ? `${where} সীমার ${count(usage.leadsUsed)}/${count(usage.leadLimit)}টি লিড ব্যবহার হয়েছে। সীমা শেষ হলে নতুন লিডে SMS যাবে না।`
      : `${usage.leadsUsed} of ${usage.leadLimit} ${where} leads used. Once the limit is reached, new leads get no SMS.`;
  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border p-4 text-sm leading-6 sm:flex-row sm:items-center sm:justify-between ${full ? "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]" : "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FCD34D]"}`}
      role="status"
    >
      <p>{text}</p>
      <button type="button" className="glow-btn w-full shrink-0 sm:w-auto" onClick={onUpgrade}>
        {bn ? "সীমা বাড়ান" : "Raise the limit"}
      </button>
    </div>
  );
}

function LockedLossTeaser({ onUpgrade }: { onUpgrade: () => void }) {
  const { locale } = useI18n();
  const bn = locale === "bn";
  const rows = bn
    ? ["অসম্পূর্ণ চেকআউট থেকে লস", "ফেক ও ডুপ্লিকেট অর্ডার থেকে লস", "ঝুঁকিপূর্ণ COD থেকে লস"]
    : ["Lost to unfinished checkouts", "Lost to fake and duplicate orders", "Lost to risky COD"];
  return (
    <section className={`${panel} relative overflow-hidden p-4 sm:p-5`} aria-labelledby="loss-locked-title">
      <h2 id="loss-locked-title" className="text-sm font-semibold text-white">
        {bn ? "কোথায় টাকা হারাচ্ছেন (গত ৩০ দিন)" : "Where you're losing money (last 30 days)"}
      </h2>
      <ul className="mt-3 grid gap-2 select-none" aria-hidden="true">
        {rows.map((row) => (
          <li key={row} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] p-3 text-sm text-[#94A3B8]">
            <span>{row}</span>
            <span className="font-numeric font-semibold text-white blur-[6px]">৳ ১২,৩৪০</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-6 text-[#CBD5E1]">
          {bn
            ? "লস রিপোর্ট গ্রোথ ও প্রো প্যাকেজে আছে। আপগ্রেড করলেই আপনার আসল হিসাব দেখাবে।"
            : "The loss report comes with Growth and Pro. Upgrade to see your real numbers."}
        </p>
        <button type="button" className="glow-btn w-full shrink-0 sm:w-auto" onClick={onUpgrade}>
          {bn ? "আপগ্রেড করুন" : "Upgrade"}
        </button>
      </div>
    </section>
  );
}

/** Last 30 days of value in taka, set against the plan price: why the subscription pays for itself. */
function ValueCard({ value }: { value: NonNullable<OverviewPayload["value30d"]> }) {
  const { tr, taka, count } = useI18n();
  const total = value.recoveredValue + value.returnSaved;
  if (total <= 0) return null;
  const times = value.planPrice > 0 ? Math.floor(total / value.planPrice) : 0;
  return (
    <section className="rounded-[1.25rem] border border-emerald/30 bg-emerald/[0.08] px-4 py-4 sm:px-5">
      <p className="text-sm text-[#A7F3D0]">{tr("গত ৩০ দিনে SalesRescue আপনার জন্য", "In the last 30 days SalesRescue brought you")}</p>
      <p className="mt-1 font-numeric text-3xl font-semibold tabular-nums text-white">{taka(total)}</p>
      <p className="mt-2 text-sm leading-6 text-[#CBD5E1]">
        {value.recoveredValue > 0
          ? tr(`${count(value.recovered)}টি হারানো অর্ডার ফেরত এসেছে (${taka(value.recoveredValue)})`, `${count(value.recovered)} lost orders came back (${taka(value.recoveredValue)})`)
          : null}
        {value.recoveredValue > 0 && value.returnSaved > 0 ? tr(", আর ", ", and ") : null}
        {value.returnSaved > 0
          ? tr(
              `${count(value.highRisk)}টি ঝুঁকির অর্ডার ধরা পড়ায় আনুমানিক ${taka(value.returnSaved)} রিটার্ন খরচ বেঁচেছে`,
              `${count(value.highRisk)} risky orders caught saved about ${taka(value.returnSaved)} in returns`,
            )
          : null}
        {tr("।", ".")}
        {times >= 2 ? (
          <span className="font-semibold text-emerald">
            {" "}
            {tr(`এটা আপনার প্যাকেজের দামের ${count(times)} গুণ।`, `That is ${times}× your plan price.`)}
          </span>
        ) : null}
      </p>
    </section>
  );
}

const SETUP_COPY: Record<SetupKey, { bn: string; en: string; whyBn: string; whyEn: string; tab: NavTab; section?: NavFocus }> = {
  orders: {
    bn: "সাইট বা Facebook পেজ যুক্ত করুন",
    en: "Connect your site or Facebook page",
    whyBn: "প্লাগইন বসান বা অর্ডার লিংক পেজে দিন। প্রথম অর্ডার এলেই এটা টিক হবে।",
    whyEn: "Install the plugin or put the order link on your page. Ticks when the first order arrives.",
    tab: "connections",
  },
  sms: {
    bn: "SMS গেটওয়ে যুক্ত করুন",
    en: "Connect an SMS gateway",
    whyBn: "অসম্পূর্ণ অর্ডারে বাংলা SMS যাবে, হারানো বিক্রি ফেরত আসবে।",
    whyEn: "Abandoned orders get a Bangla SMS, so lost sales come back.",
    tab: "settings",
    section: "sms",
  },
  booking: {
    bn: "Steadfast, Pathao বা Carrybee যুক্ত করুন",
    en: "Connect Steadfast, Pathao or Carrybee",
    whyBn: "কনফার্ম অর্ডার এক ক্লিকে কুরিয়ারে, ডেলিভারির খবর নিজে থেকে।",
    whyEn: "Confirmed orders go to the courier in one click, with delivery updates.",
    tab: "connections",
  },
  advance: {
    bn: "অগ্রিমের bKash বা Nagad নম্বর দিন",
    en: "Add a bKash or Nagad number for advances",
    whyBn: "ঝুঁকির অর্ডারে ক্রেতা ডেলিভারি চার্জ অগ্রিম পাঠাবেন।",
    whyEn: "Risky buyers can send the delivery fee upfront.",
    tab: "settings",
    section: "cod",
  },
  alerts: {
    bn: "নোটিফিকেশন চালু করুন",
    en: "Turn on notifications",
    whyBn: "অ্যাপ, ব্রাউজার বা Telegram-এ নতুন অর্ডারের খবর সাথে সাথে।",
    whyEn: "Hear about new orders right away in the app, browser or Telegram.",
    tab: "settings",
    section: "telegram",
  },
};

/** "Finish setting up" card: stays until every step is done; can be put off for three days. */
function SetupChecklist({
  steps,
  storeId,
  onNavigate,
}: {
  steps: { key: SetupKey; done: boolean }[];
  storeId: string;
  onNavigate: (tab: NavTab, focus?: NavFocus) => void;
}) {
  const { tr, count } = useI18n();
  const key = `sr-setup-snooze:${storeId}`;
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    const until = Number(window.localStorage.getItem(key) ?? 0);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the browser after mount
    setHidden(until > Date.now());
  }, [key]);
  const doneCount = steps.filter((step) => step.done).length;
  if (hidden || doneCount === steps.length) return null;
  return (
    <section className={`${panel} p-4 sm:p-5`} aria-labelledby="setup-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="setup-title" className="text-base font-semibold text-white">
            {tr("সেটআপ শেষ করুন", "Finish setting up")}
          </h2>
          <p className="mt-1 text-sm text-[#94A3B8]">
            {tr(`${count(steps.length)}টির মধ্যে ${count(doneCount)}টি হয়েছে। সব হলে SalesRescue পুরোপুরি কাজ করবে।`, `${doneCount} of ${steps.length} done. Once all are done, SalesRescue works fully.`)}
          </p>
        </div>
        <button
          type="button"
          className="rounded-full px-3 py-1.5 text-sm font-semibold text-[#94A3B8] hover:text-white"
          onClick={() => {
            window.localStorage.setItem(key, String(Date.now() + 3 * 86_400_000));
            setHidden(true);
          }}
        >
          {tr("পরে করব", "Later")}
        </button>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
        <div className="h-full rounded-full bg-emerald" style={{ width: `${Math.round((doneCount / steps.length) * 100)}%` }} />
      </div>
      <ol className="mt-4 grid gap-2">
        {steps.map((step) => {
          const c = SETUP_COPY[step.key];
          return (
            <li key={step.key} className="flex items-start gap-3 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2.5">
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${step.done ? "bg-emerald text-white" : "border border-white/25 text-transparent"}`}
                aria-hidden="true"
              >
                ✓
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${step.done ? "text-[#94A3B8] line-through decoration-1" : "text-white"}`}>
                  {tr(c.bn, c.en)}
                  <span className="sr-only">{step.done ? tr(" (হয়েছে)", " (done)") : ""}</span>
                </p>
                {!step.done ? <p className="mt-0.5 text-xs leading-5 text-[#94A3B8]">{tr(c.whyBn, c.whyEn)}</p> : null}
              </div>
              {!step.done ? (
                <button
                  type="button"
                  className="shrink-0 rounded-full border border-white/10 px-3 py-1.5 text-sm font-semibold text-[#34D399]"
                  onClick={() => onNavigate(c.tab, c.section)}
                >
                  {tr("করুন", "Do it")}
                </button>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
