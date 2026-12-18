"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { scoreColor } from "@/lib/brands";

export type GaugeMode =
  | { kind: "idle" }
  | { kind: "unverified" }
  | { kind: "blocked" }
  | { kind: "score"; ratio: number; caption: string };

export function TrustGauge({ mode, size = 168 }: { mode: GaugeMode; size?: number }) {
  const { t, percent } = useI18n();
  const ratio = mode.kind === "score" ? mode.ratio : 0;
  const stroke = Math.max(8, Math.round(size * 0.075));
  const radius = (size - stroke) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const color = mode.kind === "blocked" ? "#DC2626" : mode.kind === "score" ? scoreColor(ratio) : "var(--sr-gauge-idle)";
  const track = mode.kind === "blocked" ? "rgba(220,38,38,0.45)" : "var(--sr-gauge-track)";
  const target = circumference - (Math.min(100, Math.max(0, ratio)) / 100) * circumference;
  const anim = `gauge-fill-${Math.round(ratio)}`;
  const caption =
    mode.kind === "score" ? mode.caption : mode.kind === "blocked" ? t.risk.gaugeBlocked : mode.kind === "unverified" ? t.risk.gaugeUnverified : t.risk.gaugeIdle;
  const shown = mode.kind === "blocked" ? percent(0) : percent(ratio);
  const aria =
    mode.kind === "score"
      ? t.risk.gaugeAriaScore(shown.replace("%", ""))
      : mode.kind === "blocked"
        ? t.risk.gaugeAriaBlocked
        : mode.kind === "unverified"
          ? t.risk.gaugeAriaUnverified
          : t.risk.gaugeAriaIdle;

  return (
    <figure className="flex flex-col items-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={aria}
        className="shrink-0"
        style={mode.kind === "idle" || mode.kind === "unverified" ? undefined : { filter: `drop-shadow(0 0 12px ${color}55)` }}
      >
        <circle cx={center} cy={center} r={radius} fill="none" stroke={track} strokeWidth={stroke} />
        {mode.kind === "score" ? (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={target}
            transform={`rotate(-90 ${center} ${center})`}
            style={{ animation: `${anim} 0.7s ease` }}
          />
        ) : null}
        {mode.kind === "score" ? (
          <style>
            {`@keyframes ${anim}{from{stroke-dashoffset:${circumference}}to{stroke-dashoffset:${target}}}`}
          </style>
        ) : null}
        {mode.kind === "score" || mode.kind === "blocked" ? (
          <text
            x={center}
            y={center + size * 0.02}
            textAnchor="middle"
            fill="var(--sr-gauge-text)"
            fontSize={size * 0.22}
            fontWeight="700"
            className="font-numeric"
          >
            {shown}
          </text>
        ) : (
          <text x={center} y={center + size * 0.02} textAnchor="middle" fill="var(--sr-gauge-dim)" fontSize={size * 0.16} fontWeight="700">
            —
          </text>
        )}
      </svg>
      <figcaption className={`mt-2 text-center text-sm font-semibold ${mode.kind === "blocked" ? "text-[#FCA5A5]" : "text-ivory/80"}`}>
        {caption}
      </figcaption>
    </figure>
  );
}
