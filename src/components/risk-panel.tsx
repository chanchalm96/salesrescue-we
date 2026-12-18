"use client";

import { SampleBadge } from "@/components/sample-badge";
import { TrustRing } from "@/components/trust-ring";
import { courierColor } from "@/lib/brands";
import { formatTaka, normalizePhone } from "@/lib/format";
import {
  RISK_PRESETS,
  codDecision,
  courierPercent,
  levelLabel,
  profileForPhone,
  summarizeCouriers,
  type CourierProfile,
  type Zone,
} from "@/lib/risk";
import { primaryBtn, textField } from "@/lib/ui";
import { useMemo, useState } from "react";

const initial = profileForPhone(RISK_PRESETS[0]?.phone ?? "");
const initialProfile = initial.ok ? initial.profile : null;

const toneClass = {
  safe: "border-safe bg-[#E8F6F1]",
  warn: "border-amber bg-[#FBF6EC]",
  risk: "border-crimson bg-[#FDECEC]",
} as const;

export function RiskPanel() {
  const [phone, setPhone] = useState(RISK_PRESETS[0]?.phone ?? "");
  const [zone, setZone] = useState<Zone>("dhaka");
  const [profile, setProfile] = useState<CourierProfile | null>(initialProfile);
  const [error, setError] = useState<string | null>(null);

  function apply(raw: string) {
    const result = profileForPhone(raw);
    if (!result.ok) {
      setProfile(null);
      setError(result.message);
      return;
    }
    setError(null);
    setProfile(result.profile);
  }

  function onPhoneChange(value: string) {
    setPhone(value);
    const digits = normalizePhone(value);
    if (digits.length === 11) {
      apply(value);
      return;
    }
    setError(null);
    setProfile(null);
  }

  const summary = useMemo(() => (profile ? summarizeCouriers(profile.couriers) : null), [profile]);
  const decision = profile ? codDecision(profile.level, zone) : null;
  const hasBangla = /[০-৯]/.test(phone);

  return (
    <div className="space-y-5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm leading-6 text-muted">
          এই রেশিও ডেমো সিমুলেশন। আসল কুরিয়ার API কল হচ্ছে না।
        </p>
        <SampleBadge />
      </div>

      <div>
        <label htmlFor="risk-phone" className="mb-1.5 block text-sm font-medium">
          কাস্টমারের মোবাইল নম্বর
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="risk-phone"
            value={phone}
            inputMode="tel"
            autoComplete="off"
            spellCheck={false}
            placeholder="01XXXXXXXXX বা ০১XXXXXXXXX"
            className={textField}
            onChange={(event) => onPhoneChange(event.target.value)}
          />
          <button type="button" className={`${primaryBtn} sm:w-auto`} onClick={() => apply(phone)}>
            রেশিও দেখুন
          </button>
        </div>
        <button
          type="button"
          className="mt-2 text-left text-sm font-medium text-emerald underline-offset-4 hover:underline"
          onClick={() => {
            const sample = "০১৯১২-০০০৩৩৩";
            setPhone(sample);
            apply(sample);
          }}
        >
          বাংলা অঙ্কে চেষ্টা: ০১৯১২-০০০৩৩৩
        </button>
        {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
        {hasBangla && profile ? (
          <p className="mt-2 text-sm text-muted">
            বাংলা অঙ্ক নরমাল করা হয়েছে:{" "}
            <span className="font-numeric font-semibold tabular-nums text-ink">{profile.phone}</span>
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2" role="group" aria-label="এক-ক্লিক স্যাম্পল">
        {RISK_PRESETS.map((preset) => {
          const active = profile?.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              className={`min-h-12 rounded-xl border px-3 text-left text-sm font-medium leading-6 ${active ? "border-emerald bg-[#E6F3F1] text-ink" : "border-line bg-white text-ink"}`}
              onClick={() => {
                setPhone(preset.phone);
                apply(preset.phone);
              }}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div>
        <p className="text-sm font-medium">ডেলিভারি এলাকা</p>
        <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label="ডেলিভারি এলাকা">
          {(
            [
              ["dhaka", "ঢাকা"],
              ["outside", "ঢাকার বাইরে"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={zone === id}
              className={`min-h-12 rounded-xl border text-sm font-semibold ${zone === id ? "border-ink bg-ink text-ivory" : "border-line bg-white text-ink"}`}
              onClick={() => setZone(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {profile && summary && decision ? (
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center">
            <TrustRing ratio={profile.ratio} surface="light" size={168} />
            <div className="min-w-0 text-center sm:text-left">
              <p className="text-sm font-semibold text-ink">{levelLabel(profile.level)}</p>
              <p className="mt-2 text-sm text-muted">
                চেক করা নম্বর{" "}
                <span className="font-numeric font-semibold tabular-nums text-ink">{profile.phone}</span>
              </p>
              <p className="mt-1 font-numeric text-sm tabular-nums text-muted">{profile.ratio}% ট্রাস্ট স্কোর</p>
            </div>
          </div>

          <ul className="space-y-3">
            {profile.couriers.map((courier) => {
              const percent = courierPercent(courier);
              const color = courierColor[courier.name];
              return (
                <li key={courier.name} className="rounded-xl border border-line bg-white px-3 py-3">
                  <div className="grid items-center gap-2 sm:grid-cols-[7.5rem_minmax(0,1fr)_3.5rem]">
                    <p className="flex items-center gap-2 font-numeric text-sm font-semibold">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                      {courier.name}
                    </p>
                    <div
                      className="h-2.5 overflow-hidden rounded-full bg-[#F3F1EA]"
                      role="meter"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                      aria-label={`${courier.name} ডেলিভারি রেশিও`}
                    >
                      <div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: color }} />
                    </div>
                    <p className="font-numeric text-sm font-semibold tabular-nums sm:text-right">{percent}%</p>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                    <span className="rounded-full bg-[#E7F6EF] px-2 py-0.5 text-[#065F46]">
                      ডেলিভার্ড <span className="font-numeric tabular-nums">{courier.delivered}</span>
                    </span>
                    <span className="rounded-full bg-[#FDECEC] px-2 py-0.5 text-danger">
                      রিটার্ন <span className="font-numeric tabular-nums">{courier.returned}</span>
                    </span>
                    <span className="rounded-full bg-ivory px-2 py-0.5 text-muted">
                      মোট <span className="font-numeric tabular-nums text-ink">{courier.total}</span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <Stat label="মোট পার্সেল" value={String(summary.total)} />
            <Stat label="ডেলিভার্ড" value={String(summary.delivered)} />
            <Stat label="রিটার্ন" value={String(summary.returned)} />
            <Stat label="সামগ্রিক রেশিও" value={`${summary.ratio}%`} />
          </dl>

          <div className={`rounded-2xl border p-4 sm:p-5 ${toneClass[decision.tone]}`} aria-live="polite">
            <p className="text-xs font-semibold text-muted">স্মার্ট আংশিক COD</p>
            {decision.advance ? (
              <p className="mt-2 font-numeric text-4xl font-semibold tracking-tight tabular-nums">
                {formatTaka(decision.amount)}
              </p>
            ) : (
              <p className="mt-2 font-numeric text-3xl font-semibold tracking-tight">Full COD</p>
            )}
            <p className="mt-3 text-base font-semibold leading-7">{decision.title}</p>
            {decision.advance ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2136E] px-3 py-1 text-xs font-semibold text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
                  bKash <span className="font-numeric tabular-nums">{formatTaka(decision.amount)}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6921E] px-3 py-1 text-xs font-semibold text-[#3B2208]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#3B2208]" aria-hidden="true" />
                  Nagad <span className="font-numeric tabular-nums">{formatTaka(decision.amount)}</span>
                </span>
              </div>
            ) : null}
            <p className="mt-2 text-sm leading-6 text-muted">{decision.detail}</p>
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
          নম্বর লিখুন, অথবা ওপরের স্যাম্পল প্রিসেট বেছে নিন।
        </p>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-ivory px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 font-numeric text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
