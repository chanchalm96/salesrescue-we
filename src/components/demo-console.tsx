"use client";

import { RecoveryPanel } from "@/components/recovery-panel";
import { RiskPanel } from "@/components/risk-panel";
import { SampleBadge } from "@/components/sample-badge";
import { SampleChart } from "@/components/sample-chart";
import { SectionHeading } from "@/components/section-heading";
import { TelegramPanel } from "@/components/telegram-panel";
import { useT } from "@/lib/site-prefs";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef, useState } from "react";

const tabs = [
  { id: "overview", label: "ওভারভিউ ও চার্ট", en: "Overview & chart" },
  { id: "recovery", label: "অসম্পূর্ণ অর্ডার", en: "Abandoned orders" },
  { id: "risk", label: "৫-কুরিয়ার রিস্ক চেকার", en: "5-courier risk checker" },
  { id: "telegram", label: "Telegram রিপোর্ট", en: "Telegram report" },
] as const;

type TabId = (typeof tabs)[number]["id"];

const strip = [
  { value: "৳18,450", label: "উদ্ধারকৃত সেলস", en: "Sales recovered", delta: "+12%" },
  { value: "7", label: "ব্লক", en: "Blocked", delta: "+9%" },
  { value: "৳1,540", label: "সাশ্রয়", en: "Saved", delta: "+8%" },
];

export function DemoConsole() {
  const [tab, setTab] = useState<TabId>("overview");
  const t = useT();
  const reduce = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: stageRef, offset: ["start end", "start 0.35"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [12, 0]);
  const rise = useTransform(scrollYProgress, [0, 1], [56, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.95, 1]);

  return (
    <section id="demo" className="scroll-mt-24 bg-[#F6F4EE]">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <SectionHeading
          title={t("ড্যাশবোর্ডটা নিজে চালিয়ে দেখুন", "Click through the dashboard yourself")}
        >
          <p>{t("প্রতিদিন যে স্ক্রিনে কাজ করবেন, সেটাই। এখানের সংখ্যাগুলো নমুনা, কোনো স্টোরের আসল হিসাব নয়।", "This is the screen you'll work from every day. The numbers here are samples, not any store's real data.")}</p>
        </SectionHeading>

        <div ref={stageRef} className="mt-8 [perspective:1400px]">
        <motion.div
          style={reduce ? undefined : { rotateX, y: rise, scale }}
          className="origin-top overflow-hidden rounded-[1.4rem] border border-[#0B2A20] bg-[#041510] shadow-[0_28px_70px_rgba(4,21,16,0.28)] will-change-transform"
        >
          <div className="flex items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4">
            <span className="flex shrink-0 gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
            </span>
            <p className="min-w-0 flex-1 truncate rounded-md bg-white/8 px-3 py-1 text-center font-numeric text-xs text-ivory/70 sm:text-[13px]">
              app.salesrescue.com/dashboard
            </p>
            <span className="hidden items-center gap-1.5 rounded-full bg-white/10 px-2 py-1 font-numeric text-xs font-semibold text-[#34D399] sm:inline-flex">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
              LIVE
            </span>
            <SampleBadge tone="dark" />
          </div>
          <div className="grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-[#07231A] text-ivory">
            {strip.map((item) => (
              <div key={item.label} className="min-w-0 px-2 py-3 text-center sm:px-4">
                <p className="font-numeric text-base font-semibold tabular-nums sm:text-xl">{item.value}</p>
                <p className="font-numeric text-xs font-semibold text-[#34D399]">{item.delta}</p>
                <p className="text-xs leading-4 text-ivory/60 sm:text-[13px]">{t(item.label, item.en)}</p>
              </div>
            ))}
          </div>
          <p className="border-t border-white/10 bg-[#07231A] px-3 py-1.5 text-center text-xs text-ivory/50">
            {t("স্যাম্পল ট্রেন্ড — আসল গ্রোথ নয়", "Sample trend, not real growth")}
          </p>

          <div className="flex min-w-0 flex-col bg-[#F7F4EE] lg:flex-row">
            <div className="flex gap-2 overflow-x-auto border-b border-line bg-[#07231A] p-2 lg:w-56 lg:shrink-0 lg:flex-col lg:overflow-visible lg:border-r lg:border-b-0 lg:border-white/10 lg:p-3" role="tablist" aria-label={t("SalesRescue ডেমো", "SalesRescue demo")}>
              {tabs.map((item) => {
                const selected = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    id={`tab-${item.id}`}
                    aria-selected={selected}
                    aria-controls={`panel-${item.id}`}
                    className={`shrink-0 rounded-xl px-3 py-2.5 text-left text-sm font-semibold leading-5 whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34D399] lg:w-full lg:whitespace-normal ${selected ? "bg-white text-ink" : "text-ivory/80 hover:bg-white/10"}`}
                    onClick={() => setTab(item.id)}
                  >
                    {t(item.label, item.en)}
                  </button>
                );
              })}
            </div>

            <div className="min-w-0 flex-1">
              <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" hidden={tab !== "overview"} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold">{t("৩০ দিনের স্যাম্পল", "30-day sample")}</h3>
                  <SampleBadge />
                </div>
                <p className="mt-2 text-sm leading-6 text-muted">
                  {t(
                    "উদ্ধারকৃত সেলস বনাম ব্লক করা ঝুঁকিপূর্ণ COD। বার বা দিনের স্লাইডারে চাপলে সেই দিনের অঙ্ক বদলায়। কোনো স্টোরের আসল সেলস নয়।",
                    "Recovered sales vs. blocked risky COD. Tap a bar or move the day slider to see that day's numbers. Not any store's real sales.",
                  )}
                </p>
                <div className="mt-4 rounded-2xl border border-line bg-white p-3 sm:p-4">
                  <SampleChart />
                </div>
              </div>
              <div role="tabpanel" id="panel-recovery" aria-labelledby="tab-recovery" hidden={tab !== "recovery"}>
                <RecoveryPanel />
              </div>
              <div role="tabpanel" id="panel-risk" aria-labelledby="tab-risk" hidden={tab !== "risk"}>
                <RiskPanel />
              </div>
              <div role="tabpanel" id="panel-telegram" aria-labelledby="tab-telegram" hidden={tab !== "telegram"}>
                <TelegramPanel />
              </div>
            </div>
          </div>
        </motion.div>
        </div>
      </div>
    </section>
  );
}
