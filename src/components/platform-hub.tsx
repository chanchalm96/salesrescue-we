"use client";

import { SectionHeading } from "@/components/section-heading";
import { useState } from "react";

const connections = [
  {
    id: "woo",
    name: "WooCommerce",
    color: "#7F54B3",
    steps: [
      "প্লাগইন বা চেকআউট স্ক্রিপ্ট যুক্ত করুন",
      "অসম্পূর্ণ চেকআউট সরাসরি রিকভারি কিউতে আসে",
    ],
  },
  {
    id: "shopify",
    name: "Shopify",
    color: "#5A7A22",
    dot: "#95BF47",
    steps: [
      "স্টোর কানেক্ট করে চেকআউট ইভেন্ট চালু করুন",
      "ড্রপ করা চেকআউট একই ৩০-মিনিট SMS ফ্লোতে ঢোকে",
    ],
  },
  {
    id: "custom",
    name: "Custom Website",
    color: "#0F766E",
    steps: [
      "অর্ডার ফর্ম বা চেকআউটে স্ক্রিপ্ট বসান",
      "লিড ড্যাশবোর্ডে অসম্পূর্ণ অর্ডার হিসেবে আসে",
    ],
  },
  {
    id: "facebook",
    name: "Facebook Page",
    color: "#1877F2",
    steps: [
      "রেডি ১-পেজ অর্ডার লিংক শেয়ার করুন",
      "পেজের লিডে ৩০ মিনিটের বাংলা SMS ও কল/WhatsApp চলে",
    ],
  },
  {
    id: "webhook",
    name: "Webhook API",
    color: "#0F766E",
    steps: [
      "অর্ডার তৈরির ইভেন্ট ওয়েবহুকে পাঠান",
      "রিকভারি, কুরিয়ার স্ক্যান ও Telegram রিপোর্ট একই নিয়মে চলে",
    ],
  },
] as const;

type ConnectionId = (typeof connections)[number]["id"];

export function PlatformHub() {
  const [activeId, setActiveId] = useState<ConnectionId>("woo");
  const active = connections.find((item) => item.id === activeId) ?? connections[0];

  return (
    <section id="connect" className="scroll-mt-24 px-4 pb-16 sm:px-6 sm:pb-24" aria-labelledby="connect-title">
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading titleId="connect-title" kicker="কানেকশন" title="আপনার স্ট্যাক যেভাবে যুক্ত হয়">
          <p>প্ল্যাটফর্ম চাপলে সেটআপের ১–২ ধাপ বদলায়। এটি কানেকশনের নকশা — এই পেজ থেকে কোনো স্টোর যুক্ত হচ্ছে না।</p>
        </SectionHeading>

        <div className="mt-8 rounded-3xl border border-line bg-white p-4 shadow-[0_16px_40px_rgba(7,30,23,0.05)] sm:p-6">
          <div className="flex flex-wrap gap-2" role="group" aria-label="প্ল্যাটফর্ম">
            {connections.map((item) => {
              const selected = item.id === active.id;
              const dot = "dot" in item ? item.dot : item.color;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-semibold ${selected ? "bg-ivory text-ink" : "border-line bg-white text-ink"}`}
                  style={selected ? { borderColor: item.color, boxShadow: `0 0 0 1px ${item.color}` } : undefined}
                  onClick={() => setActiveId(item.id)}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: dot }} aria-hidden="true" />
                  <span className="font-numeric">{item.name}</span>
                </button>
              );
            })}
          </div>

          <div key={active.id} className="notice-pop mt-6 grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center">
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl border bg-ivory px-4 py-3" style={{ borderColor: active.color }}>
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: "dot" in active ? active.dot : active.color }}
                    aria-hidden="true"
                  />
                  <span className="font-numeric">{active.name}</span>
                </p>
              </div>
              <span className="h-px w-10 flex-1 bg-[#9ED9CF]" aria-hidden="true" />
              <div className="rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-ivory">
                <span className="font-numeric">SalesRescue</span>
              </div>
            </div>
            <ol className="space-y-3">
              {active.steps.map((step, index) => (
                <li key={step} className="flex gap-3 rounded-xl bg-ivory px-3 py-3">
                  <span className="font-numeric text-sm font-semibold text-emerald">{index + 1}</span>
                  <p className="text-sm leading-6">{step}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
