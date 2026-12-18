"use client";

import { scoreColor } from "@/lib/brands";
import { useT } from "@/lib/site-prefs";
import { useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

export function TrustRing({
  ratio,
  size = 148,
  surface = "dark",
  animate = true,
}: {
  ratio: number;
  size?: number;
  surface?: "dark" | "light";
  animate?: boolean;
}) {
  const reduce = useReducedMotion();
  const t = useT();
  const [animated, setAnimated] = useState(animate ? 0 : ratio);
  const shown = !animate || reduce ? ratio : animated;
  const stroke = Math.max(8, Math.round(size * 0.075));
  const radius = (size - stroke) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const color = scoreColor(ratio);
  const track = surface === "dark" ? "rgba(255,255,255,0.12)" : "#E6E4DD";
  const label = surface === "dark" ? "#FAF9F6" : "#071E17";
  const offset = circumference - (Math.min(100, Math.max(0, shown)) / 100) * circumference;

  useEffect(() => {
    if (!animate || reduce) return;
    const frame = requestAnimationFrame(() => setAnimated(ratio));
    return () => cancelAnimationFrame(frame);
  }, [animate, ratio, reduce]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`${t("ট্রাস্ট স্কোর", "Trust score")} ${ratio}%`}
      className="shrink-0"
      style={{ filter: `drop-shadow(0 0 10px ${color}55)` }}
    >
      <circle cx={center} cy={center} r={radius} fill="none" stroke={track} strokeWidth={stroke} />
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${center} ${center})`}
        style={{ transition: reduce ? undefined : "stroke-dashoffset 0.7s ease, stroke 0.35s ease" }}
      />
      <text
        x={center}
        y={center - size * 0.06}
        textAnchor="middle"
        fill={label}
        className="font-numeric"
        fontSize={size * 0.22}
        fontWeight="700"
      >
        {ratio}%
      </text>
      <text
        x={center}
        y={center + size * 0.14}
        textAnchor="middle"
        fill={surface === "dark" ? "rgba(250,249,246,0.62)" : "#4B5B55"}
        fontSize={size * 0.09}
      >
        {t("ট্রাস্ট স্কোর", "Trust score")}
      </text>
    </svg>
  );
}
