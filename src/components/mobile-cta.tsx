"use client";

import { OpenDemoButton } from "@/components/demo-request";
import { useT } from "@/lib/site-prefs";
import { primaryBtn, secondaryBtn } from "@/lib/ui";

export function MobileCtaBar() {
  const t = useT();
  return (
    <div className="mobile-cta fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ivory/95 px-3 pt-2 shadow-[0_-8px_24px_rgba(7,30,23,0.05)] backdrop-blur md:hidden">
      <div className="mx-auto grid max-w-lg gap-2">
        <div className="grid grid-cols-2 gap-2">
          <a href="#demo" className={secondaryBtn}>
            {t("লাইভ ডেমো", "Live demo")}
          </a>
          <OpenDemoButton className={primaryBtn}>{t("ডেমো বুক করুন", "Book a demo")}</OpenDemoButton>
        </div>
        <div className="flex items-center justify-center gap-4 pb-0.5 text-sm">
          <a href="/login" className="font-medium text-muted">
            {t("লগইন", "Log in")}
          </a>
          <a href="/signup" className="font-semibold text-emerald">
            {t("অ্যাকাউন্ট খুলুন", "Sign up")}
          </a>
        </div>
      </div>
    </div>
  );
}
