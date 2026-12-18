"use client";

import { useT } from "@/lib/site-prefs";

export function SampleBadge({
  className = "",
  tone = "light",
}: {
  className?: string;
  tone?: "light" | "dark";
}) {
  const t = useT();
  const surface =
    tone === "dark"
      ? "border-white/15 bg-white/10 text-ivory"
      : "border-line bg-ivory text-muted";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-5 ${surface} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-amber" aria-hidden="true" />
      {t("স্যাম্পল ডেটা", "Sample data")}
    </span>
  );
}
