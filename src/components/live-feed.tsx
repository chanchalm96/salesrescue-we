"use client";

import { useT } from "@/lib/site-prefs";

const feed = [
  {
    id: "4092",
    name: "সুমাইয়া আক্তার",
    nameEn: "Sumaiya Akter",
    channel: "WooCommerce",
    channelEn: "WooCommerce",
    detail: "Steadfast 94%",
    detailEn: "Steadfast 94%",
    result: "Full COD অনুমোদিত",
    resultEn: "Full COD approved",
    accent: "#10B981",
  },
  {
    id: "4091",
    name: "রাকিব হাসান",
    nameEn: "Rakib Hasan",
    channel: "Facebook Page",
    channelEn: "Facebook Page",
    detail: "রেশিও ৩১%",
    detailEn: "Ratio 31%",
    result: "৳১৩০ bKash অগ্রিম",
    resultEn: "৳130 bKash advance",
    accent: "#E2136E",
  },
  {
    id: "4090",
    name: "তানহা রহমান",
    nameEn: "Tanha Rahman",
    channel: "অসম্পূর্ণ চেকআউট",
    channelEn: "Abandoned checkout",
    detail: "৩০মি. SMS",
    detailEn: "30-min SMS",
    result: "উদ্ধারকৃত ৳২,৪৫০",
    resultEn: "Recovered ৳2,450",
    accent: "#F59E0B",
  },
] as const;

function FeedCopy({ hidden = false }: { hidden?: boolean }) {
  const t = useT();
  const items = feed.map((row) => (
    <div
      key={hidden ? `${row.id}-copy` : row.id}
      className="rounded-xl border border-white/10 bg-black/25 px-3 py-2"
      style={{ boxShadow: `inset 3px 0 0 ${row.accent}` }}
    >
      <p className="text-[13px] leading-5 text-white">
        <span className="font-numeric font-semibold tabular-nums">#{row.id}</span>
        {" • "}
        {t(row.name, row.nameEn)}
        {" • "}
        <span className="font-numeric">{t(row.channel, row.channelEn)}</span>
      </p>
      <p className="text-[13px] leading-5 text-ivory/75">
        <span className="font-numeric">{t(row.detail, row.detailEn)}</span>
        {" • "}
        {t(row.result, row.resultEn)}
      </p>
    </div>
  ));

  if (hidden) {
    return (
      <div className="flex flex-col gap-2 pb-2" aria-hidden="true">
        {items}
      </div>
    );
  }

  return <div className="flex flex-col gap-2 pb-2">{items}</div>;
}

export function LiveFeed() {
  const t = useT();
  return (
    <div className="mt-4">
      <p className="mb-2 text-[11px] font-semibold tracking-wide text-ivory/55">{t("সিমুলেটেড অর্ডার ফিড", "Simulated order feed")}</p>
      <div className="feed-window" aria-label={t("স্যাম্পল অর্ডার ফিড", "Sample order feed")}>
        <div className="feed-stream">
          <FeedCopy />
          <FeedCopy hidden />
        </div>
      </div>
    </div>
  );
}
