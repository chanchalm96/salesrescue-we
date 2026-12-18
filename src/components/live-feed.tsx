const feed = [
  {
    id: "4092",
    name: "সুমাইয়া আক্তার",
    channel: "WooCommerce",
    detail: "Steadfast 94%",
    result: "Full COD অনুমোদিত",
    accent: "#10B981",
  },
  {
    id: "4091",
    name: "রাকিব হাসান",
    channel: "Facebook Page",
    detail: "রেশিও ৩১%",
    result: "৳১৩০ bKash অগ্রিম",
    accent: "#E2136E",
  },
  {
    id: "4090",
    name: "তানহা রহমান",
    channel: "অসম্পূর্ণ চেকআউট",
    detail: "৩০মি. SMS",
    result: "উদ্ধারকৃত ৳২,৪৫০",
    accent: "#F59E0B",
  },
] as const;

function FeedCopy({ hidden = false }: { hidden?: boolean }) {
  const items = feed.map((row) => (
    <div
      key={hidden ? `${row.id}-copy` : row.id}
      className="rounded-xl border border-white/10 bg-black/25 px-3 py-2"
      style={{ boxShadow: `inset 3px 0 0 ${row.accent}` }}
    >
      <p className="text-[13px] leading-5 text-white">
        <span className="font-numeric font-semibold tabular-nums">#{row.id}</span>
        {" • "}
        {row.name}
        {" • "}
        <span className="font-numeric">{row.channel}</span>
      </p>
      <p className="text-[13px] leading-5 text-ivory/75">
        <span className="font-numeric">{row.detail}</span>
        {" • "}
        {row.result}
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
  return (
    <div className="mt-4">
      <p className="mb-2 text-[11px] font-semibold tracking-wide text-ivory/55">সিমুলেটেড অর্ডার ফিড</p>
      <div className="feed-window" aria-label="স্যাম্পল অর্ডার ফিড">
        <div className="feed-stream">
          <FeedCopy />
          <FeedCopy hidden />
        </div>
      </div>
    </div>
  );
}
