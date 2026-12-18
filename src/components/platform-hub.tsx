"use client";

import { LogoMark } from "@/components/logo";
import { INTEGRATIONS } from "@/lib/integrations";
import { useT } from "@/lib/site-prefs";
import { Code2 } from "lucide-react";
import { useEffect, useState } from "react";

type PlatformKey = "woocommerce" | "shopify" | "custom" | "facebook";

const PLATFORMS: Array<{
  key: PlatformKey;
  name: string;
  color: string;
  stepBn: string;
  stepEn: string;
  timeBn: string;
  timeEn: string;
}> = [
  {
    key: "woocommerce",
    name: "WooCommerce",
    color: "#7F54B3",
    stepBn: "১-লাইনের স্ক্রিপ্ট থিমের footer-এ বসান, চেকআউটের লিড নিজে থেকে আসবে।",
    stepEn: "Paste a 1-line script in your theme footer; checkout leads arrive on their own.",
    timeBn: "~৫ মিনিট",
    timeEn: "~5 min",
  },
  {
    key: "shopify",
    name: "Shopify",
    color: "#5E8E3E",
    stepBn: "theme.liquid-এ স্ক্রিপ্টটা পেস্ট করুন, ব্যস।",
    stepEn: "Paste the script into theme.liquid. That's it.",
    timeBn: "~৫ মিনিট",
    timeEn: "~5 min",
  },
  {
    key: "custom",
    name: "Custom Website",
    color: "#10B981",
    stepBn: "যেকোনো সাইটে একটা <script> ট্যাগ বসালেই চলবে।",
    stepEn: "One <script> tag on any site is enough.",
    timeBn: "~৫ মিনিট",
    timeEn: "~5 min",
  },
  {
    key: "facebook",
    name: "Facebook Page",
    color: "#0866FF",
    stepBn: "রেডি অর্ডার লিংক পেজে শেয়ার করুন। কোনো কোড লাগবে না।",
    stepEn: "Share the ready order link on your page. No code needed.",
    timeBn: "~২ মিনিট",
    timeEn: "~2 min",
  },
];

const ICON_PATH: Partial<Record<PlatformKey, string>> = {
  shopify: INTEGRATIONS.find((item) => item.name === "Shopify")?.path,
  facebook: INTEGRATIONS.find((item) => item.name === "Facebook Page")?.path,
};

function PlatformIcon({ platform }: { platform: (typeof PLATFORMS)[number] }) {
  const path = ICON_PATH[platform.key];
  return (
    <span
      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg shadow-[0_2px_8px_rgba(0,0,0,0.12)]"
      style={{ backgroundColor: platform.color, color: "#ffffff" }}
      aria-hidden="true"
    >
      {path ? (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
          <path d={path} />
        </svg>
      ) : platform.key === "custom" ? (
        <Code2 className="h-4 w-4" />
      ) : (
        <span className="font-sans text-[13px] font-bold leading-none">W</span>
      )}
    </span>
  );
}

/** The "works on every platform" card: platforms take turns lighting up; tapping one shows how it connects. */
export function PlatformHub() {
  const t = useT();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setActive((current) => (current + 1) % PLATFORMS.length), 2600);
    return () => window.clearInterval(id);
  }, [paused]);

  const current = PLATFORMS[active] ?? PLATFORMS[0];

  return (
    <div className="relative mt-5 rounded-xl border border-line bg-ivory p-4">
      <div className="relative mx-auto flex h-14 w-14 items-center justify-center">
        <span
          className="sr-hub-ping absolute inset-0 rounded-full"
          style={{ backgroundColor: current.color }}
          aria-hidden="true"
        />
        <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#0A1F17] shadow-[0_6px_18px_rgba(10,31,23,0.28)]">
          <LogoMark tone="light" className="h-8 w-8" />
          <span className="sr-only">SalesRescue</span>
        </span>
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-2">
        {PLATFORMS.map((platform, index) => {
          const on = index === active;
          return (
            <li key={platform.key}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setActive(index);
                  setPaused(true);
                }}
                className={`relative flex w-full flex-col items-center gap-1.5 rounded-lg border bg-white px-1.5 py-2.5 text-center text-[12.5px] font-semibold text-ink transition-all duration-300 ${on ? "-translate-y-0.5 shadow-[0_8px_20px_rgba(7,30,23,0.10)]" : "border-line opacity-80 hover:opacity-100"}`}
                style={on ? { borderColor: platform.color, boxShadow: `0 0 0 1px ${platform.color}, 0 8px 20px rgba(7,30,23,0.10)` } : undefined}
              >
                <PlatformIcon platform={platform} />
                <span className="font-numeric leading-5 whitespace-nowrap">{platform.name}</span>
                {on ? (
                  <span className="absolute right-2 top-2 h-2 w-2 animate-pulse rounded-full" style={{ backgroundColor: platform.color }} aria-hidden="true" />
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      <div key={current.key} className="sr-hub-step mt-3 rounded-lg border border-line bg-white px-3 py-2.5" aria-live="polite">
        <p className="flex items-center justify-between gap-2 text-[12px] font-semibold" style={{ color: current.color }}>
          <span>{t("কীভাবে যুক্ত করবেন", "How to connect")}</span>
          <span className="rounded-full px-2 py-0.5 text-[11px] text-white" style={{ backgroundColor: current.color }}>
            {t(current.timeBn, current.timeEn)}
          </span>
        </p>
        <p className="mt-1 text-[13px] leading-5 text-muted">{t(current.stepBn, current.stepEn)}</p>
      </div>
    </div>
  );
}
