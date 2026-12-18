"use client";

import { OpenDemoButton } from "@/components/demo-request";
import { useT } from "@/lib/site-prefs";
import { primaryBtn } from "@/lib/ui";
import { useEffect, useState } from "react";

/** Phones: one clear action, shown once the visitor scrolls past the hero. */
export function MobileCtaBar() {
  const t = useT();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > window.innerHeight * 0.8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className={`mobile-cta fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ivory/95 px-3 pt-2 shadow-[0_-8px_24px_rgba(7,30,23,0.05)] backdrop-blur transition-transform duration-300 md:hidden ${show ? "translate-y-0" : "translate-y-full"}`}
      inert={!show}
    >
      <div className="mx-auto flex max-w-lg items-center gap-3 pb-2">
        <a href="/login" className="shrink-0 px-2 text-sm font-semibold text-ink">
          {t("লগইন", "Log in")}
        </a>
        <OpenDemoButton className={`${primaryBtn} flex-1`}>{t("ফ্রি ডেমো বুক করুন", "Book a free demo")}</OpenDemoButton>
      </div>
    </div>
  );
}
