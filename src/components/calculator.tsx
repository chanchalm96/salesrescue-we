"use client";

import { SectionHeading } from "@/components/section-heading";
import { estimateReturnLoss } from "@/lib/calculator";
import { calculatorDisclaimer } from "@/lib/content";
import { formatTaka } from "@/lib/format";
import { useId, useMemo, useState, type CSSProperties } from "react";

export function Calculator() {
  const [daily, setDaily] = useState(50);
  const [rate, setRate] = useState(18);
  const [loss, setLoss] = useState(220);
  const estimate = useMemo(
    () => estimateReturnLoss({ dailyOrders: daily, returnRatePercent: rate, lossPerReturn: loss }),
    [daily, loss, rate],
  );
  const savingsShare =
    estimate.monthlyLoss > 0
      ? Math.round((estimate.savingsIfReturnsDrop40 / estimate.monthlyLoss) * 100)
      : 0;

  return (
    <section id="calculator" className="scroll-mt-24 bg-[#041510] text-ivory">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-start">
        <SectionHeading tone="dark" kicker="হিসাব" title="COD রিটার্ন লস ক্যালকুলেটর">
          <p>
            দৈনিক অর্ডার, রিটার্ন হার ও প্রতি পার্সেল ক্ষতি বসালে মাসিক ক্ষতি আর ৪০% রিটার্ন কমলে সম্ভাব্য সাশ্রয় সাথে সাথে বদলায়।
          </p>
        </SectionHeading>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-5 sm:p-7">
          <p className="text-xs font-semibold tracking-wide text-[#FBBF24]">আনুমানিক হিসাব</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2" aria-live="polite">
            <div className="rounded-xl border border-white/10 bg-black/20 p-4">
              <p className="text-sm leading-6 text-ivory/70">মাসে আনুমানিক রিটার্ন ক্ষতি</p>
              <p className="mt-2 font-numeric text-3xl font-semibold tracking-tight tabular-nums text-white">
                {formatTaka(estimate.monthlyLoss)}
              </p>
            </div>
            <div className="rounded-xl border border-[#10B981]/50 bg-[#0B2A20] p-4 shadow-[0_0_32px_rgba(16,185,129,0.22)]">
              <p className="text-sm leading-6 text-ivory/70">রিটার্ন ৪০% কমলে মাসে সম্ভাব্য সাশ্রয়</p>
              <p className="mt-2 font-numeric text-3xl font-semibold tracking-tight tabular-nums text-[#34D399]">
                {formatTaka(estimate.savingsIfReturnsDrop40)}
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4">
            <div className="flex h-28 items-end gap-4">
              <div className="flex h-full min-w-0 flex-1 flex-col justify-end">
                <div className="h-full rounded-t-lg bg-[#DC2626]" />
              </div>
              <div className="flex h-full min-w-0 flex-1 flex-col justify-end">
                <div className="rounded-t-lg bg-[#10B981]" style={{ height: `${savingsShare}%` }} />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-4 text-xs leading-5">
              <p>
                <span className="mb-1 block h-1.5 w-6 rounded-full bg-[#DC2626]" aria-hidden="true" />
                বর্তমান মাসিক রিটার্ন ক্ষতি
                <span className="mt-1 block font-numeric text-sm font-semibold tabular-nums text-white">
                  {formatTaka(estimate.monthlyLoss)}
                </span>
              </p>
              <p>
                <span className="mb-1 block h-1.5 w-6 rounded-full bg-[#10B981]" aria-hidden="true" />
                সম্ভাব্য সাশ্রয়
                <span className="mt-1 block font-numeric text-sm font-semibold tabular-nums text-[#34D399]">
                  {formatTaka(estimate.savingsIfReturnsDrop40)}
                </span>
              </p>
            </div>
          </div>

          <p className="mt-4 font-numeric text-sm tabular-nums text-ivory/60">
            {daily} × 30 × {rate}% × {formatTaka(loss)}
          </p>

          <div className="mt-6 space-y-6">
            <Slider
              label="দৈনিক গড় অর্ডার সংখ্যা"
              min={10}
              max={300}
              step={1}
              value={daily}
              display={String(daily)}
              onChange={setDaily}
            />
            <Slider
              label="গড় COD রিটার্ন হার (%)"
              min={5}
              max={40}
              step={1}
              value={rate}
              display={`${rate}%`}
              onChange={setRate}
            />
            <Slider
              label="প্রতি রিটার্ন পার্সেলে মোট ক্ষতি"
              hint="ডেলিভারি + প্যাকেজিং + অপারেশন"
              min={180}
              max={320}
              step={5}
              value={loss}
              display={formatTaka(loss)}
              onChange={setLoss}
            />
          </div>
          <p className="mt-6 text-sm leading-6 text-ivory/70">{calculatorDisclaimer}</p>
        </div>
      </div>
    </section>
  );
}

function Slider({
  label,
  hint,
  min,
  max,
  step,
  value,
  display,
  onChange,
}: {
  label: string;
  hint?: string;
  min: number;
  max: number;
  step: number;
  value: number;
  display: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const fill = max === min ? 0 : ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-ivory">
          {label}
          {hint ? <span className="mt-1 block font-normal text-ivory/60">{hint}</span> : null}
        </label>
        <span className="font-numeric text-lg font-semibold tabular-nums text-[#34D399]">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={display}
        className="range-emerald"
        style={{ "--fill": `${fill}%` } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div className="flex justify-between font-numeric text-xs tabular-nums text-ivory/50">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}
