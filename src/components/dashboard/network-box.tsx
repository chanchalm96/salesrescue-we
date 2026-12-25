"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { Users } from "lucide-react";

export type NetworkView = { shops: number; delivered: number; returned: number; fake: number; blockedBy: number; ratio: number | null; level: "none" | "good" | "mixed" | "bad" };

const TONE: Record<NetworkView["level"], string> = {
  none: "border-white/10 bg-white/6",
  good: "border-[#10B981]/30 bg-[#10B981]/10",
  mixed: "border-[#F59E0B]/30 bg-[#F59E0B]/10",
  bad: "border-[#EF4444]/30 bg-[#EF4444]/10",
};

/** What all SalesRescue shops together know about the number. Counts only, never which shop. */
export function NetworkBox({ network }: { network?: NetworkView | null }) {
  const { tr, count } = useI18n();
  if (!network) return null;
  const parts = [
    network.delivered ? tr(`${count(network.delivered)}টা ডেলিভারি`, `${count(network.delivered)} delivered`) : "",
    network.returned ? tr(`${count(network.returned)}টা ফেরত`, `${count(network.returned)} returned`) : "",
    network.fake ? tr(`${count(network.fake)} বার ফেক মার্ক`, `marked fake ${count(network.fake)}×`) : "",
    network.blockedBy ? tr(`${count(network.blockedBy)}টা দোকানের ব্লকলিস্টে`, `on ${count(network.blockedBy)} shops' blocklists`) : "",
  ].filter(Boolean);
  const verdict = {
    none: tr("SalesRescue-এর কোনো দোকানে এই নম্বরের রেকর্ড এখনো নেই।", "No SalesRescue shop has a record for this number yet."),
    good: tr("অন্য দোকানগুলোতে ভালো ক্রেতা।", "A good buyer at other shops."),
    mixed: tr("মিশ্র রেকর্ড, কল করে নিশ্চিত হোন।", "Mixed record; call to confirm."),
    bad: tr("অন্য দোকানে ঝামেলা করেছে, সাবধান।", "Caused trouble at other shops; be careful."),
  }[network.level];
  return (
    <div className={`rounded-2xl border p-4 text-sm leading-6 ${TONE[network.level]}`}>
      <p className="flex items-center gap-2 font-semibold text-white">
        <Users className="h-4 w-4" aria-hidden="true" />
        {tr("SalesRescue নেটওয়ার্ক", "SalesRescue network")}
        {network.ratio !== null ? <span className="font-numeric tabular-nums">· {count(network.ratio)}%</span> : null}
      </p>
      <p className="text-ivory/80">{verdict}</p>
      {parts.length ? (
        <p className="text-ivory/75">
          {network.shops ? tr(`${count(network.shops)}টা দোকান মিলিয়ে: `, `Across ${count(network.shops)} shops: `) : ""}
          {parts.join(" · ")}
        </p>
      ) : null}
      <p className="mt-1 text-xs text-ivory/50">{tr("কোন দোকানের তথ্য তা দেখানো হয় না, শুধু মোট সংখ্যা।", "Only totals are shown, never which shop.")}</p>
    </div>
  );
}
