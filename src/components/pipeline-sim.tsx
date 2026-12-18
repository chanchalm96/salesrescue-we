"use client";

import { SampleBadge } from "@/components/sample-badge";
import { SectionHeading } from "@/components/section-heading";
import { stepMarks } from "@/lib/content";
import { codDecision } from "@/lib/risk";
import { useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

const steps = ["অর্ডার/লিড এলো", "৫ কুরিয়ার স্ক্যান (180ms)", "স্মার্ট রুল / SMS", "স্টোর ও Telegram আপডেট"] as const;

const goodDecision = codDecision("low", "dhaka");
const riskDecision = codDecision("high", "outside");

const recoverySms = "আপনার কার্টে ৳2,450 এর অর্ডার অসম্পূর্ণ আছে। এক ট্যাপে শেষ করুন।";

const scenarios = [
  {
    id: "good",
    label: "ভালো কাস্টমার ৯২%",
    details: [
      "#4092 • সুমাইয়া আক্তার • WooCommerce • ঢাকা",
      "Steadfast 94% • সামগ্রিক ৯২% • ১৮০ মিলিসেকেন্ডে স্ক্যান",
      goodDecision.title,
      "স্ট্যাটাস স্টোরে ও Telegram-এ লেখা হয়েছে",
    ],
    pill: "Full COD অনুমোদিত",
    pillClass: "bg-[#E7F6EF] text-[#065F46]",
    promptLabel: "স্মার্ট রুল",
    prompt: `${goodDecision.title} ${goodDecision.detail}`,
  },
  {
    id: "risk",
    label: "ঝুঁকিপূর্ণ কাস্টমার ৩১%",
    details: [
      "#4091 • রাকিব হাসান • Facebook Page • ঢাকার বাইরে",
      "রেশিও ৩১% • পাঁচ কুরিয়ারেই দুর্বল ডেলিভারি",
      riskDecision.title,
      "অগ্রিম না এলে অর্ডার আটকে Telegram-এ নোট যায়",
    ],
    pill: "bKash ৳130 অগ্রিম",
    pillClass: "bg-[#E2136E] text-white",
    promptLabel: "bKash প্রম্পট",
    prompt: `${riskDecision.title} ${riskDecision.detail}`,
  },
  {
    id: "checkout",
    label: "অসম্পূর্ণ চেকআউট",
    details: [
      "#4090 • তানহা রহমান • কার্ট ৳2,450 • ৩০ মিনিটের উইন্ডো",
      "নম্বর পড়া হয়েছে — রিকভারি SMS-এর আগে স্ক্যান শেষ",
      recoverySms,
      "উদ্ধারকৃত ৳2,450 স্টোর কাউন্টার ও Telegram সারাংশে যোগ",
    ],
    pill: "উদ্ধারকৃত ৳2,450",
    pillClass: "bg-[#E6F3F1] text-emerald",
    promptLabel: "বাংলা SMS",
    prompt: recoverySms,
  },
] as const;

type ScenarioId = (typeof scenarios)[number]["id"];

export function PipelineSim() {
  const reduce = useReducedMotion();
  const [scenarioId, setScenarioId] = useState<ScenarioId>("good");
  const [step, setStep] = useState(3);
  const [playing, setPlaying] = useState(false);
  const scenario = scenarios.find((item) => item.id === scenarioId) ?? scenarios[0];

  useEffect(() => {
    if (!playing || step >= 3) return;
    const timer = window.setTimeout(() => setStep((current) => current + 1), 680);
    return () => window.clearTimeout(timer);
  }, [playing, step]);

  function choose(id: ScenarioId) {
    setScenarioId(id);
    if (reduce) {
      setPlaying(false);
      setStep(3);
      return;
    }
    setStep(0);
    setPlaying(true);
  }

  return (
    <section id="pipeline" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20" aria-labelledby="pipeline-title">
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeading titleId="pipeline-title" kicker="লাইভ পাইপলাইন" title="অর্ডার ঢুকলে কী হয়">
            <p>তিনটি স্যাম্পল দৃশ্য। চাপলে চার ধাপ জ্বলে ওঠে এবং শেষে SMS বা bKash প্রম্পট দেখায়।</p>
          </SectionHeading>
          <SampleBadge />
        </div>

        <div className="mt-8 flex flex-col gap-2 sm:flex-row" role="group" aria-label="পাইপলাইন দৃশ্য">
          {scenarios.map((item) => {
            const selected = item.id === scenario.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                className={`min-h-12 flex-1 rounded-xl border px-3 text-sm font-semibold ${selected ? "border-ink bg-ink text-ivory" : "border-line bg-white text-ink"}`}
                onClick={() => choose(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0">
            <div className="relative">
            <div className="pointer-events-none absolute top-4 bottom-8 left-[15px] w-0.5 bg-[#E6E4DD] xl:hidden" aria-hidden="true" />
              <div
                className="flow-sheen-y pointer-events-none absolute top-4 left-[15px] w-0.5 xl:hidden"
                style={{ height: `calc((100% - 3rem) * ${step / 3})` }}
                aria-hidden="true"
              />
              <span
                className="flow-orb pointer-events-none absolute left-[11px] z-10 h-2.5 w-2.5 rounded-full bg-[#34D399] xl:hidden"
                style={{ top: `calc(1rem + (100% - 3rem) * ${step / 3})` }}
                aria-hidden="true"
              />
              <div className="pointer-events-none absolute top-[15px] right-[12%] left-[12%] hidden h-0.5 xl:block" aria-hidden="true">
                <div className="absolute inset-0 bg-[#E6E4DD]" />
                <div className="flow-sheen absolute inset-y-0 left-0" style={{ width: `${(step / 3) * 100}%` }} />
                <span className="flow-orb absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#34D399]" style={{ left: `${(step / 3) * 100}%` }} />
              </div>
            <ol className="grid gap-3 xl:grid-cols-4">
              {steps.map((title, index) => {
                const reached = index <= step;
                return (
                  <li key={title} className="relative flex min-w-0 gap-3 xl:block">
                    <span
                      className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-numeric text-xs font-semibold xl:mx-auto xl:mb-3 ${reached ? "bg-emerald text-white" : "border border-line bg-white text-muted"}`}
                    >
                      {stepMarks[index]}
                    </span>
                    <div className={`min-w-0 flex-1 rounded-2xl border p-4 ${reached ? "border-[#9ED9CF] bg-white shadow-[0_10px_30px_rgba(15,118,110,0.08)]" : "border-line bg-white/60"}`}>
                      <h3 className="text-sm font-semibold leading-6">{title}</h3>
                      <p className={`mt-2 text-sm leading-6 ${reached ? "text-ink" : "text-muted"}`}>{scenario.details[index]}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
            </div>

            <div className="mt-4 rounded-2xl border border-line bg-white p-4 sm:p-5" aria-live="polite">
          {step >= 2 ? (
            <div key={`${scenario.id}-${step >= 3 ? "done" : "rule"}`} className="notice-pop">
              <p className="text-xs font-semibold text-muted">{scenario.promptLabel}</p>
              <p className="mt-2 max-w-3xl text-sm leading-7">{scenario.prompt}</p>
              {step >= 3 ? (
                <p className="mt-3">
                  <span className={`inline-flex min-h-8 items-center rounded-full px-3 text-sm font-semibold ${scenario.pillClass}`}>
                    {scenario.pill}
                  </span>
                </p>
              ) : (
                <p className="mt-3 text-sm text-muted">স্টোর ও Telegram আপডেট হচ্ছে…</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">
              {playing ? "স্ক্যান চলছে — স্ট্যাটাস এখনো ফায়ার হয়নি।" : "একটি দৃশ্য চাপলে পাইপলাইন আবার চলবে।"}
            </p>
          )}
            </div>
          </div>
          <PhonePreview scenarioId={scenario.id} reveal={step >= 2 || !playing} />
        </div>
      </div>
    </section>
  );
}

function PhonePreview({ scenarioId, reveal }: { scenarioId: ScenarioId; reveal: boolean }) {
  return (
    <div className="mx-auto w-full max-w-[18rem] lg:sticky lg:top-24 lg:mx-0">
      <div className="rounded-[2rem] border-[10px] border-[#141414] bg-[#141414] shadow-[0_24px_50px_rgba(4,21,16,0.25)]">
        <div className="relative overflow-hidden rounded-[1.3rem] bg-[#0E1621] text-ivory">
          <div className="flex items-center justify-between px-4 pt-2.5 font-numeric text-[11px] font-semibold text-white">
            <span>9:41</span>
            <span className="flex items-center gap-1" aria-hidden="true">
              <span className="h-1.5 w-3 rounded-sm bg-white/80" />
              <span className="h-2 w-4 rounded-sm border border-white/80" />
            </span>
          </div>
          <span className="absolute top-2 left-1/2 h-4 w-14 -translate-x-1/2 rounded-full bg-black" aria-hidden="true" />
          <div className="min-h-[18rem] px-3 pt-5 pb-4">
            <SampleBadge tone="dark" />
            {reveal ? <PhoneAlert scenarioId={scenarioId} /> : <p className="phone-swap mt-6 text-sm text-ivory/70">সিগন্যাল যাচ্ছে…</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function PhoneAlert({ scenarioId }: { scenarioId: ScenarioId }) {
  if (scenarioId === "good") {
    return (
      <div className="phone-swap mt-4 rounded-2xl border border-[#10B981]/40 bg-[#0B2A20] p-3">
        <p className="text-[11px] font-semibold text-[#34D399]">মার্চেন্ট অ্যালার্ট</p>
        <p className="mt-2 text-sm leading-6">
          অর্ডার #4092 অনুমোদিত • Steadfast 94% • ফুল COD কনফার্মড (অতিরিক্ত ঝামেলা ছাড়া)
        </p>
      </div>
    );
  }

  if (scenarioId === "risk") {
    return (
      <div className="phone-swap mt-4 rounded-2xl bg-white p-3 text-ink">
        <p className="flex items-center gap-2 text-[11px] font-semibold">
          <span className="h-2 w-2 rounded-full bg-[#E2136E]" aria-hidden="true" />
          <span className="text-[#E2136E]">bKash</span>
          <span className="h-2 w-2 rounded-full bg-[#F6921E]" aria-hidden="true" />
          <span className="text-[#9A5B10]">Nagad</span>
        </p>
        <p className="mt-2 text-sm leading-6">
          অর্ডার কনফার্ম করতে শুধু ডেলিভারি চার্জ ৳১৩০ bKash/Nagad অগ্রিম দিন • বাকি টাকা হাতে পেয়ে দিন
        </p>
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-[#E7F6EF] px-2.5 py-2 text-[11px] font-semibold leading-5 text-[#065F46]">
          <svg viewBox="0 0 16 16" className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true">
            <path fill="#065F46" d="M8 1.2 13.2 3.4v4.2c0 3.1-2.2 5.3-5.2 6.3C5 12.9 2.8 10.7 2.8 7.6V3.4L8 1.2Z" />
          </svg>
          সম্ভাব্য রিটার্ন লস ৳২২০ বাঁচানো হয়েছে
        </p>
      </div>
    );
  }

  return (
    <div className="phone-swap mt-4">
      <p className="text-[11px] font-semibold text-ivory/60">৩০ মিনিট পর পাঠানো</p>
      <div className="mt-2 rounded-2xl rounded-tl-md bg-white px-3 py-3 text-sm leading-6 text-ink">
        আসসালামু আলাইকুম! আপনার কার্টে রাখা অর্ডারটি এখনো অসম্পূর্ণ আছে। ১ ক্লিকে কনফার্ম করুন →
      </div>
      <p className="mt-3 inline-flex rounded-full bg-[#D9F7E6] px-3 py-1.5 text-xs font-semibold text-[#065F46]">
        ১-ট্যাপ কল / WhatsApp
      </p>
    </div>
  );
}
