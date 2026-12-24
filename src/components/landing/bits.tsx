"use client";

import { bnNum, taka } from "@/lib/landing/content";
import { ShoppingCart } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

/** Scrolls to the order form, picking a product there when one is given. */
export function OrderLink({ productId, className, children }: { productId?: string; className?: string; children: ReactNode }) {
  return (
    <a
      href="#order"
      className={className}
      onClick={(event) => {
        event.preventDefault();
        if (productId) window.dispatchEvent(new CustomEvent("lp-pick", { detail: productId }));
        document.getElementById("order")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
    >
      {children}
    </a>
  );
}

/** Counts down to the shop's real offer end. Hidden once the time is over. */
export function Countdown({ endsAt, className, boxClass }: { endsAt: string; className?: string; boxClass?: string }) {
  const end = Date.parse(endsAt);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  if (now === null || !(end > now)) return null;
  const s = Math.floor((end - now) / 1000);
  const parts: [number, string][] = [
    [Math.floor(s / 86400), "দিন"],
    [Math.floor((s % 86400) / 3600), "ঘণ্টা"],
    [Math.floor((s % 3600) / 60), "মিনিট"],
    [s % 60, "সেকেন্ড"],
  ];
  return (
    <div className={className} role="timer" aria-label="অফার শেষ হতে বাকি">
      {parts.map(([value, label]) => (
        <span key={label} className={boxClass}>
          <b className="block text-2xl leading-none tabular-nums">{bnNum(String(value).padStart(2, "0"))}</b>
          <span className="mt-1 block text-xs">{label}</span>
        </span>
      ))}
    </div>
  );
}

/** Phone screens: a bar stuck to the bottom with the price and an order button, until the form is in view. */
export function StickyOrderBar({ price, cta }: { price: number; cta: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const form = document.getElementById("order");
    const onScroll = () => {
      const past = window.scrollY > 500;
      const top = form?.getBoundingClientRect().top ?? 99999;
      setShow(past && top > window.innerHeight * 0.9);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-[var(--lp-line)] bg-[var(--lp-card)] px-3 py-2.5 shadow-[0_-6px_20px_rgba(0,0,0,0.08)] transition-transform md:hidden ${show ? "translate-y-0" : "translate-y-full"}`}
    >
      <div className="mx-auto flex max-w-xl items-center gap-3">
        <span className="text-lg font-bold text-[var(--lp-ink)]">{taka(price)}</span>
        <OrderLink className="flex flex-1 items-center justify-center gap-2 rounded-[var(--lp-radius,10px)] bg-[var(--lp-btn,var(--lp-p))] py-3 font-bold text-[var(--lp-on-btn,#fff)]">
          <ShoppingCart className="h-5 w-5" aria-hidden /> {cta}
        </OrderLink>
      </div>
    </div>
  );
}

/** Remembers which design this visitor got, so a split test shows them the same one next time. */
export function VisitorPin({ pageId, design }: { pageId: string; design: string }) {
  useEffect(() => {
    document.cookie = `lp_${pageId.slice(0, 8)}=${design}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
  }, [pageId, design]);
  return null;
}
