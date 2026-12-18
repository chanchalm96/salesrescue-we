"use client";

import { api } from "@/lib/api-client";
import { formatTaka } from "@/lib/format";
import { card, secondaryBtn } from "@/lib/ui";
import type { OverviewStats, SessionStore } from "@/lib/view-types";
import { useEffect, useState } from "react";

type Payload = {
  courierLive: boolean;
  avgReturnCost: number;
  estimatedReturnCostSaved: number;
  week: OverviewStats;
  all: OverviewStats;
};

const cards = [
  { key: "incomplete", label: "অসম্পূর্ণ লিড" },
  { key: "recovered", label: "উদ্ধার" },
  { key: "ordered", label: "অর্ডার" },
  { key: "highRisk", label: "উচ্চ ঝুঁকি / ব্লক" },
  { key: "smsSent", label: "SMS পাঠানো" },
] as const;

export function OverviewTab({
  store,
  onNavigate,
}: {
  store: SessionStore;
  onNavigate: (tab: "leads" | "connections" | "settings") => void;
}) {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api<Payload>("/api/dashboard/overview", { signal: controller.signal })
      .then(setData)
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught.message : "ডেটা লোড করা যায়নি।");
      });
    return () => controller.abort();
  }, []);

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!data) return <p className="text-sm text-muted">আসল হিসাব লোড হচ্ছে…</p>;

  const empty = data.all.leads === 0;

  return (
    <div className="grid gap-4">
      {empty ? (
        <section className={`${card} p-5`}>
          <h2 className="text-lg font-semibold text-ink">এখনো কোনো লিড নেই</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            নতুন স্টোর ০ থেকে শুরু হয়। কানেকশন হাব থেকে স্নিপেট বা ফেসবুক অর্ডার লিংক যোগ করলে এখানে আসল সংখ্যা আসবে।
          </p>
        </section>
      ) : null}
      {!store.courierLive ? (
        <p className="rounded-2xl border border-line bg-white px-4 py-3 text-sm leading-6 text-muted">
          লাইভ কুরিয়ার API কী এখনো যোগ হয়নি। কুরিয়ার চেক <span className="font-semibold text-ink">স্টোর হিস্ট্রি / আনভেরিফায়েড</span> হিসেবে দেখাবে।
        </p>
      ) : null}
      <StatBlock title="গত ৭ দিন" stats={data.week} recoveredValue={data.week.recoveredValue} />
      <StatBlock title="সব সময়" stats={data.all} recoveredValue={data.all.recoveredValue} />
      <section className={`${card} p-5`}>
        <h2 className="text-lg font-semibold text-ink">আনুমানিক রিটার্ন খরচ সাশ্রয়</h2>
        <p className="mt-2 font-numeric text-3xl font-semibold text-ink">{formatTaka(data.estimatedReturnCostSaved)}</p>
        <p className="mt-2 text-sm leading-6 text-muted">
          গত ৭ দিনের উচ্চ ঝুঁকি/ব্লক সংখ্যা × স্টোরের গড় রিটার্ন খরচ {formatTaka(data.avgReturnCost)}। এটি আনুমানিক হিসাব, মাপা সাশ্রয় নয়।
        </p>
      </section>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={secondaryBtn} onClick={() => onNavigate("leads")}>
          লিড দেখুন
        </button>
        <button type="button" className={secondaryBtn} onClick={() => onNavigate("connections")}>
          কানেকশন হাব
        </button>
        <button type="button" className={secondaryBtn} onClick={() => onNavigate("settings")}>
          সেটিংস
        </button>
      </div>
    </div>
  );
}

function StatBlock({ title, stats, recoveredValue }: { title: string; stats: OverviewStats; recoveredValue: number }) {
  return (
    <section className={`${card} p-5`}>
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cards.map((item) => (
          <div key={item.key} className="rounded-xl bg-ivory px-3 py-3">
            <dt className="text-xs text-muted">{item.label}</dt>
            <dd className="mt-1 font-numeric text-2xl font-semibold text-ink">{stats[item.key]}</dd>
          </div>
        ))}
        <div className="rounded-xl bg-ivory px-3 py-3">
          <dt className="text-xs text-muted">উদ্ধারকৃত মূল্য</dt>
          <dd className="mt-1 font-numeric text-2xl font-semibold text-ink">{formatTaka(recoveredValue)}</dd>
        </div>
      </dl>
    </section>
  );
}
