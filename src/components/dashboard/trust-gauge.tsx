"use client";

import { scoreColor } from "@/lib/brands";

export type GaugeMode =
  | { kind: "idle" }
  | { kind: "unverified" }
  | { kind: "blocked" }
  | { kind: "score"; ratio: number; caption: string };

export function TrustGauge({ mode, size = 168 }: { mode: GaugeMode; size?: number }) {
  const ratio = mode.kind === "score" ? mode.ratio : 0;
  const stroke = Math.max(8, Math.round(size * 0.075));
  const radius = (size - stroke) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const color = mode.kind === "blocked" ? "#DC2626" : mode.kind === "score" ? scoreColor(ratio) : "rgba(255,255,255,0.38)";
  const track = mode.kind === "blocked" ? "rgba(220,38,38,0.45)" : "rgba(255,255,255,0.14)";
  const target = circumference - (Math.min(100, Math.max(0, ratio)) / 100) * circumference;
  const anim = `gauge-fill-${Math.round(ratio)}`;
  const caption =
    mode.kind === "score" ? mode.caption : mode.kind === "blocked" ? "ব্লকড" : mode.kind === "unverified" ? "আনভেরিফায়েড" : "চেক বাকি";
  const aria =
    mode.kind === "score"
      ? `ট্রাস্ট স্কোর ${ratio} শতাংশ`
      : mode.kind === "blocked"
        ? "ট্রাস্ট স্কোর ০ শতাংশ, ব্লকড"
        : mode.kind === "unverified"
          ? "ট্রাস্ট স্কোর আনভেরিফায়েড"
          : "ট্রাস্ট স্কোর এখনো চেক হয়নি";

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
            fill="#FAF9F6"
            fontSize={size * 0.22}
            fontWeight="700"
            className="font-numeric"
          >
            {mode.kind === "blocked" ? "0%" : `${Math.round(ratio)}%`}
          </text>
        ) : (
          <text x={center} y={center + size * 0.02} textAnchor="middle" fill="rgba(250,249,246,0.72)" fontSize={size * 0.16} fontWeight="700">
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
