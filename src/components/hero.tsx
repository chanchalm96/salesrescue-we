"use client";

import { useT } from "@/lib/site-prefs";
import { EcosystemBar } from "@/components/ecosystem-bar";
import { LiveFeed } from "@/components/live-feed";
import { SampleBadge } from "@/components/sample-badge";
import { TrustRing } from "@/components/trust-ring";

const kpis = [
  { value: "৳18,450", valueEn: "৳18,450", label: "উদ্ধারকৃত সেলস", labelEn: "Sales recovered", delta: "+12%" },
  { value: "7টি", valueEn: "7", label: "ব্লক", labelEn: "Blocked", delta: "+9%" },
  { value: "৳1,540", valueEn: "৳1,540", label: "সাশ্রয়", labelEn: "Saved", delta: "+8%" },
];

export function Hero() {
  const t = useT();
  return (
    <section id="top" aria-labelledby="hero-title" className="hero-shell relative overflow-hidden text-ivory">
      <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="pointer-events-none absolute -left-16 top-10 h-72 w-72 rounded-full bg-[#10B981]/20 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute right-0 top-24 h-80 w-80 rounded-full bg-[#F59E0B]/12 blur-3xl" aria-hidden="true" />

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pb-14 pt-24 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12 lg:pb-16 lg:pt-28">
        <div className="min-w-0">
          <p className="inline-flex max-w-full rounded-full border border-white/15 bg-white/10 px-3 py-1 text-sm font-medium leading-6 text-ivory">
            {t("বাংলাদেশের অনলাইন স্টোর ও F-Commerce-এর জন্য", "For Bangladeshi online stores and F-Commerce")}
          </p>
          <h1 id="hero-title" className="mt-5 text-[2.05rem] font-semibold leading-[1.28] tracking-tight text-balance text-white sm:text-5xl sm:leading-[1.18]">
            {t("অসম্পূর্ণ অর্ডার ফিরিয়ে আনুন,", "Bring back abandoned orders,")}{" "}
            {t("", "stop ")}
            <span className="bg-gradient-to-r from-[#34D399] to-[#FBBF24] bg-clip-text text-transparent">
              {t("ফেক COD রিটার্ন", "fake COD returns")}
            </span>
            {t(" থামান।", ".")}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-8 text-ivory/75 sm:text-lg">
            {t(
              "WooCommerce, Shopify, কাস্টম ওয়েবসাইট কিংবা শুধু Facebook পেজ—এক ড্যাশবোর্ডেই অসম্পূর্ণ চেকআউট রিকভারি, ৫ কুরিয়ারের ডেলিভারি রেশিও চেক এবং স্মার্ট আংশিক COD।",
              "WooCommerce, Shopify, a custom website or just a Facebook page. One dashboard for abandoned checkout recovery, delivery ratio checks across 5 couriers, and smart partial COD.",
            )}
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <a href="#demo" className="glow-btn">
              {t("লাইভ ডেমো চালিয়ে দেখুন", "Try the live demo")}
            </a>
            <a href="#calculator" className="glass-btn">
              {t("লস ক্যালকুলেটর", "Loss calculator")}
            </a>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
            <a href="/signup" className="font-semibold text-[#34D399]">
              {t("অ্যাকাউন্ট খুলুন", "Sign up")}
            </a>
            <a href="/login" className="font-medium text-ivory/80 hover:text-white">
              {t("লগইন", "Log in")}
            </a>
          </div>
        </div>

        <div className="relative min-w-0">
          <aside
            aria-label={t("আজকের রিকভারি সারসংক্ষেপ", "Today's recovery summary")}
            className="rounded-[1.4rem] border border-white/12 bg-[#07231A]/80 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="live-dot h-2 w-2 rounded-full bg-[#10B981]" aria-hidden="true" />
                <p className="font-numeric text-xs font-semibold tracking-wide text-[#34D399]">LIVE</p>
              </div>
              <SampleBadge tone="dark" />
            </div>
            <p className="mt-3 text-sm font-semibold text-ivory">{t("আজকের রিকভারি সারসংক্ষেপ", "Today's recovery summary")}</p>
            <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-center">
              <TrustRing ratio={92} size={132} animate={false} />
              <ul className="grid w-full flex-1 grid-cols-1 gap-2">
                {kpis.map((item) => (
                  <li key={item.label} className="rounded-xl border border-white/10 bg-white/6 px-3 py-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-numeric text-xl font-semibold leading-none tabular-nums text-white">{t(item.value, item.valueEn)}</p>
                      <p className="font-numeric text-[11px] font-semibold text-[#34D399]">{item.delta}</p>
                    </div>
                    <p className="mt-1 text-xs text-ivory/65">{t(item.label, item.labelEn)}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <CourierPill />
              <BkashPill />
            </div>
            <LiveFeed />
          </aside>
        </div>
      </div>
      <EcosystemBar />
    </section>
  );
}

function CourierPill() {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#041510] px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-[#00B795]" aria-hidden="true" />
      <span className="font-numeric">Steadfast 94%</span>
    </span>
  );
}

function BkashPill() {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#041510] px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-[#E2136E]" aria-hidden="true" />
      <span>
        bKash <span className="font-numeric">৳130</span> {t("অগ্রিম", "advance")}
      </span>
    </span>
  );
}
