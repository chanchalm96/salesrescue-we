"use client";

import { LiveFeed } from "@/components/live-feed";
import { SampleBadge } from "@/components/sample-badge";
import { TrustRing } from "@/components/trust-ring";
import { useT } from "@/lib/site-prefs";
import { INTEGRATIONS } from "@/lib/integrations";
import { Check } from "lucide-react";

const kpis = [
  { value: "৳18,450", label: "উদ্ধারকৃত সেলস", labelEn: "Sales recovered" },
  { value: "7", label: "ঝুঁকিপূর্ণ অর্ডার ব্লক", labelEn: "Risky orders blocked" },
  { value: "৳1,540", label: "রিটার্ন খরচ বাঁচল", labelEn: "Return costs saved" },
];


export function Hero() {
  const t = useT();
  const promises = [
    t("১৪ দিন সম্পূর্ণ ফ্রি", "14 days completely free"),
    t("কার্ড লাগবে না", "No card needed"),
    t("বাংলায় সাপোর্ট", "Support in Bangla"),
  ];
  return (
    <section id="top" aria-labelledby="hero-title" className="hero-shell relative overflow-hidden text-ivory">
      <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="pointer-events-none absolute -left-16 top-10 h-72 w-72 rounded-full bg-[#10B981]/20 blur-3xl" aria-hidden="true" />

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pb-14 pt-28 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:pb-20 lg:pt-36">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#34D399]">
            {t("বাংলাদেশের অনলাইন স্টোর ও F-Commerce-এর জন্য", "For Bangladeshi online stores and F-Commerce")}
          </p>
          <h1 id="hero-title" className="mt-4 text-[2.1rem] font-semibold leading-[1.25] tracking-tight text-balance text-white sm:text-[3.4rem] sm:leading-[1.15]">
            {t("অসম্পূর্ণ অর্ডার ফিরিয়ে আনুন, ফেক COD রিটার্ন থামান।", "Win back abandoned orders. Stop fake COD returns.")}
          </h1>
          <p className="mt-6 max-w-xl text-[17px] leading-8 text-ivory/75">
            {t(
              "অর্ডার নেওয়ার আগেই নম্বরের ৫ কুরিয়ারের হিস্ট্রি দেখুন, ঝুঁকিপূর্ণ অর্ডারে শুধু ডেলিভারি চার্জ অগ্রিম নিন, আর অসম্পূর্ণ চেকআউটে ৩০ মিনিটে বাংলা SMS পাঠান। সব এক ড্যাশবোর্ডে।",
              "See a number's history across 5 couriers before you accept the order, ask for the delivery fee upfront only on risky orders, and send a Bangla SMS to abandoned checkouts within 30 minutes. All in one dashboard.",
            )}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="/signup" className="glow-btn">{t("১৪ দিন ফ্রি শুরু করুন", "Start 14-day free trial")}</a>
            <a href="#demo" className="glass-btn">
              {t("ড্যাশবোর্ড ঘুরে দেখুন", "Explore the dashboard")}
            </a>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ivory/70">
            {promises.map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative min-w-0">
          <aside
            aria-label={t("নমুনা ড্যাশবোর্ড", "Sample dashboard")}
            className="rounded-[1.4rem] border border-white/12 bg-[#07231A]/80 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.35)] backdrop-blur-xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ivory">{t("আজকের সারসংক্ষেপ", "Today at a glance")}</p>
              <SampleBadge tone="dark" />
            </div>
            <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
              <TrustRing ratio={92} size={124} animate={false} />
              <ul className="grid w-full flex-1 gap-2">
                {kpis.map((item) => (
                  <li key={item.label} className="flex items-baseline justify-between gap-3 rounded-xl border border-white/10 bg-white/6 px-3.5 py-2.5">
                    <span className="text-sm text-ivory/70">{t(item.label, item.labelEn)}</span>
                    <span className="font-numeric text-lg font-semibold tabular-nums text-white">{item.value}</span>
                  </li>
                ))}
              </ul>
            </div>
            <LiveFeed />
          </aside>
        </div>
      </div>

      <div className="relative border-t border-white/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:gap-8">
          <p className="shrink-0 text-sm text-ivory/60">{t("যেসবের সাথে কাজ করে", "Works with")}</p>
          <div className="sr-logos min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]">
            <div className="sr-logos-track gap-x-7 gap-y-3 font-numeric text-[15px] font-semibold text-ivory/80">
              {[0, 1].map((copy) => (
                <ul key={copy} className="flex shrink-0 gap-x-7 gap-y-3 pr-7" aria-hidden={copy === 1 ? "true" : undefined}>
                  {INTEGRATIONS.map((item) => (
                    <li key={item.name} className="inline-flex items-center gap-2 whitespace-nowrap">
                      <span
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg shadow-[0_2px_8px_rgba(0,0,0,0.12)]"
                        style={{ backgroundColor: item.logo && !item.tile ? "#ffffff" : item.color, color: "#ffffff" }}
                        aria-hidden="true"
                      >
                        {item.logo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.logo} alt="" width={28} height={28} loading="lazy" className={item.tile ? "h-full w-full object-cover" : "h-[22px] w-[22px] object-contain"} />
                        ) : item.path ? (
                          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                            <path d={item.path} />
                          </svg>
                        ) : (
                          <span className={`font-sans font-bold leading-none ${(item.initials ?? "").length > 1 ? "text-[9px]" : "text-[12px]"}`}>{item.initials}</span>
                        )}
                      </span>
                      {item.name}
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
