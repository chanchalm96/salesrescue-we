"use client";

import { OpenDemoButton } from "@/components/demo-request";
import { useT } from "@/lib/site-prefs";

export function FinalCta() {
  const t = useT();
  return (
    <section className="bg-[#041510] px-4 py-16 text-ivory sm:px-6 sm:py-24">
      <div className="mx-auto w-full max-w-3xl text-center">
        <h2 className="text-[1.7rem] font-semibold leading-snug tracking-tight text-balance text-white sm:text-4xl">
          {t("আপনার স্টোরের জন্য ফ্রি ডেমো সেটআপ দেখতে চান?", "Want to see a free demo set up for your store?")}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-base leading-8 text-ivory/75">
          {t(
            "নাম, স্টোর বা পেজ লিংক, দৈনিক অর্ডার ও WhatsApp নম্বর দিন। কনফার্মেশন শুধু এই পেজেই থাকে।",
            "Share your name, store or page link, daily orders and WhatsApp number. The confirmation stays on this page only.",
          )}
        </p>
        <OpenDemoButton className="glow-btn mt-8">{t("ডেমো রিকোয়েস্ট করুন", "Request a demo")}</OpenDemoButton>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-sm">
          <a href="/signup" className="font-semibold text-[#34D399]">
            {t("অ্যাকাউন্ট খুলুন", "Sign up")}
          </a>
          <a href="/login" className="font-medium text-ivory/80 hover:text-white">
            {t("লগইন", "Log in")}
          </a>
        </div>
      </div>
    </section>
  );
}
