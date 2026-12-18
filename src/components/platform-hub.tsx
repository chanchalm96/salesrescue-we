"use client";

import { LogoMark } from "@/components/logo";
import { useState } from "react";

const nodes = [
  {
    id: "woo",
    name: "WooCommerce",
    kind: "স্টোর",
    color: "#A78BFA",
    caption: "চেকআউটে ১-লাইন JS স্নিপেট বসালে অসম্পূর্ণ অর্ডার সরাসরি রিকভারি কিউতে আসে।",
  },
  {
    id: "shopify",
    name: "Shopify",
    kind: "স্টোর",
    color: "#95BF47",
    caption: "Shopify চেকআউটে একই ১-লাইন JS স্নিপেট ধরলে ৩০ মিনিটের বাংলা SMS চলে।",
  },
  {
    id: "custom",
    name: "কাস্টম ওয়েবসাইট",
    kind: "যেকোনো সাইট",
    color: "#34D399",
    caption: "যেকোনো সাইটের অর্ডার ফর্মে ১-লাইন JS স্নিপেট যোগ করলেই লিড সেভ হয়।",
  },
  {
    id: "facebook",
    name: "Facebook পেজ",
    kind: "১-পেজ অর্ডার লিংক",
    color: "#60A5FA",
    caption: (
      <>
        পেজে <span className="font-numeric">/order/your-store</span> লিংক দিলেই অর্ডার, রিস্ক চেক ও আংশিক COD চলে।
      </>
    ),
  },
  {
    id: "webhook",
    name: "Webhook ও API",
    kind: "যেকোনো প্ল্যাটফর্ম",
    color: "#FBBF24",
    caption: "অর্ডার কমপ্লিট হলে Webhook URL-এ POST করলে রিকভারি বন্ধ হয়ে স্ট্যাটাস আপডেট হয়।",
  },
] as const;

type NodeId = (typeof nodes)[number]["id"];

const slots = [
  { x: 50, y: 13 },
  { x: 86, y: 38 },
  { x: 73, y: 84 },
  { x: 27, y: 84 },
  { x: 14, y: 38 },
] as const;

export function PlatformHub() {
  const [activeId, setActiveId] = useState<NodeId>("woo");
  const active = nodes.find((item) => item.id === activeId) ?? nodes[0];

  return (
    <section id="connect" className="scroll-mt-24 bg-[#08110E] px-4 py-16 text-ivory sm:px-6 sm:py-24" aria-labelledby="connect-title">
      <div className="relative mx-auto w-full max-w-6xl overflow-hidden rounded-[1.6rem] border border-white/10 bg-[#0E1716] px-4 py-10 sm:px-8 sm:py-14">
        <div className="pointer-events-none absolute top-0 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-[#10B981]/15 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold text-[#34D399]">কানেকশন</p>
          <h2 id="connect-title" className="mt-2 text-[1.7rem] font-semibold leading-snug tracking-tight text-balance text-white sm:text-4xl">
            বাংলাদেশের যেকোনো স্টোর স্ট্যাকের সাথেই ফিট হয়
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-base leading-8 text-white/60">
            WooCommerce, Shopify, কাস্টম সাইট, Facebook পেজ বা Webhook — এক ড্যাশবোর্ডে রিকভারি ও রিস্ক গার্ড।
          </p>
        </div>

        <div className="relative mx-auto mt-8 hidden h-[34rem] max-w-5xl lg:block">
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {nodes.map((item, index) => {
              const slot = slots[index];
              const selected = item.id === active.id;
              if (!slot) return null;
              return (
                <line
                  key={item.id}
                  x1="50"
                  y1="50"
                  x2={slot.x}
                  y2={slot.y}
                  stroke={selected ? "#34D399" : "rgba(255,255,255,0.38)"}
                  strokeWidth={selected ? 2.6 : 1.4}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          </svg>
          <div className="absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
            <Core />
          </div>
          {nodes.map((item, index) => {
            const slot = slots[index];
            if (!slot) return null;
            return (
              <NodeButton
                key={item.id}
                item={item}
                selected={item.id === active.id}
                className="absolute z-20 w-44 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                onSelect={() => setActiveId(item.id)}
              />
            );
          })}
        </div>

        <div className="relative mt-8 lg:hidden">
          <div className="flex justify-center">
            <Core />
          </div>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {nodes.map((item) => (
              <NodeButton key={item.id} item={item} selected={item.id === active.id} onSelect={() => setActiveId(item.id)} />
            ))}
          </div>
        </div>

        <p className="relative mx-auto mt-6 max-w-3xl text-center text-sm leading-7 text-white/75 sm:text-base" aria-live="polite">
          {active.caption}
        </p>
      </div>
    </section>
  );
}

function Core() {
  return (
    <div className="relative flex h-36 w-36 items-center justify-center">
      <span className="absolute inset-0 rounded-full border border-[#10B981]/25" aria-hidden="true" />
      <span className="absolute inset-3 rounded-full border border-[#10B981]/40" aria-hidden="true" />
      <span className="absolute inset-6 rounded-full border border-[#34D399]/50 bg-[#10B981]/15 shadow-[0_0_36px_rgba(16,185,129,0.45)]" aria-hidden="true" />
      <div className="relative px-3 text-center">
        <LogoMark className="mx-auto h-9 w-9" tone="light" />
        <p className="mt-1 font-numeric text-[11px] font-semibold leading-4 text-white">SalesRescue.com</p>
      </div>
    </div>
  );
}

function NodeButton({
  item,
  selected,
  onSelect,
  className = "",
  style,
}: {
  item: (typeof nodes)[number];
  selected: boolean;
  onSelect: () => void;
  className?: string;
  style?: { left: string; top: string };
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`rounded-2xl border px-3 py-3 text-left transition ${className} ${
        selected ? "border-[#34D399] bg-[#10241C] shadow-[0_0_24px_rgba(16,185,129,0.28)]" : "border-white/10 bg-[#101614] hover:border-white/25"
      }`}
      style={style}
      onMouseEnter={onSelect}
      onFocus={onSelect}
      onClick={onSelect}
    >
      <span className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
        <span className="text-sm font-semibold text-white">{item.name}</span>
      </span>
      <span className="mt-1 block text-xs text-white/55">{item.kind}</span>
    </button>
  );
}
