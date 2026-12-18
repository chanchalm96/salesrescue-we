"use client";

import { OpenDemoButton } from "@/components/demo-request";
import { primaryBtn, secondaryBtn } from "@/lib/ui";

export function MobileCtaBar() {
  return (
    <div className="mobile-cta fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ivory/95 px-3 pt-2 shadow-[0_-8px_24px_rgba(7,30,23,0.05)] backdrop-blur md:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-2 gap-2">
        <a href="#demo" className={secondaryBtn}>
          লাইভ ডেমো
        </a>
        <OpenDemoButton className={primaryBtn}>ডেমো বুক করুন</OpenDemoButton>
      </div>
    </div>
  );
}
