"use client";

import { formatTaka } from "@/lib/format";
import { sampleDayMax, sampleDays } from "@/lib/sample-series";
import { useT } from "@/lib/site-prefs";
import { useState } from "react";

const WIDTH = 640;
const HEIGHT = 220;
const PAD_L = 46;
const PAD_R = 8;
const PAD_T = 12;
const PAD_B = 22;
const INNER_W = WIDTH - PAD_L - PAD_R;
const INNER_H = HEIGHT - PAD_T - PAD_B;
const SLOT = INNER_W / sampleDays.length;
const BASE = PAD_T + INNER_H;

function yOf(value: number): number {
  return BASE - (value / sampleDayMax) * INNER_H;
}

function axisLabel(value: number): string {
  return `৳${Math.round(value / 1000)}k`;
}

function blockedArea(): string {
  const start = `${(PAD_L + SLOT / 2).toFixed(1)} ${BASE.toFixed(1)}`;
  const line = sampleDays
    .map((point, index) => {
      const x = PAD_L + index * SLOT + SLOT / 2;
      return `L ${x.toFixed(1)} ${yOf(point.blocked).toFixed(1)}`;
    })
    .join(" ");
  const endX = PAD_L + (sampleDays.length - 1) * SLOT + SLOT / 2;
  return `M ${start} ${line} L ${endX.toFixed(1)} ${BASE.toFixed(1)} Z`;
}

function blockedLine(): string {
  return sampleDays
    .map((point, index) => {
      const x = PAD_L + index * SLOT + SLOT / 2;
      const command = index === 0 ? "M" : "L";
      return `${command} ${x.toFixed(1)} ${yOf(point.blocked).toFixed(1)}`;
    })
    .join(" ");
}

const areaPath = blockedArea();
const linePath = blockedLine();

export function SampleChart() {
  const [day, setDay] = useState(30);
  const t = useT();
  const selected = sampleDays[day - 1] ?? sampleDays[0];
  if (!selected) return null;

  function selectFromPointer(clientX: number, bounds: DOMRect) {
    const viewX = ((clientX - bounds.left) / bounds.width) * WIDTH;
    const index = Math.floor((viewX - PAD_L) / SLOT);
    if (index < 0 || index >= sampleDays.length) return;
    setDay(index + 1);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4 text-[13px] font-semibold text-muted">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#10B981]" aria-hidden="true" />
          {t("উদ্ধারকৃত সেলস (৳)", "Recovered sales (৳)")}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#DC2626]" aria-hidden="true" />
          {t("ব্লক করা ঝুঁকিপূর্ণ COD", "Blocked risky COD")}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mt-3 w-full touch-none font-numeric"
        aria-hidden="true"
        onPointerDown={(event) => selectFromPointer(event.clientX, event.currentTarget.getBoundingClientRect())}
      >
        <line x1={PAD_L} y1={yOf(sampleDayMax / 2)} x2={WIDTH - PAD_R} y2={yOf(sampleDayMax / 2)} stroke="#E6E4DD" />
        <line x1={PAD_L} y1={BASE} x2={WIDTH - PAD_R} y2={BASE} stroke="#E6E4DD" />
        <text x="0" y={yOf(sampleDayMax) + 4} fill="#4B5B55" fontSize="11">
          {axisLabel(sampleDayMax)}
        </text>
        <text x="0" y={yOf(sampleDayMax / 2) + 4} fill="#4B5B55" fontSize="11">
          {axisLabel(sampleDayMax / 2)}
        </text>
        <path d={areaPath} fill="#DC2626" opacity="0.16" />
        <path d={linePath} fill="none" stroke="#DC2626" strokeWidth="2" />
        {sampleDays.map((point, index) => {
          const barW = SLOT * 0.58;
          const x = PAD_L + index * SLOT + (SLOT - barW) / 2;
          const y = yOf(point.recovered);
          const active = point.day === selected.day;
          return (
            <g key={point.day}>
              {active ? (
                <rect x={PAD_L + index * SLOT} y={PAD_T} width={SLOT} height={INNER_H} fill="#0F766E" opacity="0.08" />
              ) : null}
              <rect x={x} y={y} width={barW} height={Math.max(0, BASE - y)} rx="2" fill={active ? "#0F766E" : "#10B981"} />
            </g>
          );
        })}
        {[1, 10, 20, 30].map((label) => (
          <text key={label} x={PAD_L + (label - 0.5) * SLOT} y={HEIGHT - 4} textAnchor="middle" fill="#4B5B55" fontSize="11">
            {label}
          </text>
        ))}
      </svg>
      <label className="mt-2 block text-sm font-medium" htmlFor="sample-day">
        {t("দিন নির্বাচন", "Pick a day")}
        <input
          id="sample-day"
          type="range"
          min={1}
          max={30}
          step={1}
          value={day}
          aria-valuemin={1}
          aria-valuemax={30}
          aria-valuenow={day}
          aria-valuetext={t(
            `দিন ${day}, উদ্ধার ${formatTaka(selected.recovered)}, ব্লক ${formatTaka(selected.blocked)}`,
            `Day ${day}, recovered ${formatTaka(selected.recovered)}, blocked ${formatTaka(selected.blocked)}`,
          )}
          onChange={(event) => setDay(Number(event.target.value))}
        />
      </label>
      <p className="text-sm leading-6" aria-live="polite">
        {t("দিন", "Day")} <span className="font-numeric font-semibold tabular-nums">{selected.day}</span>
        {" · "}{t("উদ্ধারকৃত সেলস", "Recovered sales")}{" "}
        <span className="font-numeric font-semibold tabular-nums">{formatTaka(selected.recovered)}</span>
        {" · "}{t("ব্লক করা ঝুঁকিপূর্ণ COD", "Blocked risky COD")}{" "}
        <span className="font-numeric font-semibold tabular-nums">{formatTaka(selected.blocked)}</span>
      </p>
    </div>
  );
}
