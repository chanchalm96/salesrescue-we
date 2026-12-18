"use client";

import { OpenDemoButton } from "@/components/demo-request";
import { SectionHeading } from "@/components/section-heading";
import { pilotBullets, pilotBulletsEn, pricingNote, pricingNoteEn, standardBullets, standardBulletsEn } from "@/lib/content";
import { useT } from "@/lib/site-prefs";
import { card, primaryBtn, secondaryBtn } from "@/lib/ui";
import { Check } from "lucide-react";

export function Pricing() {
  const t = useT();
  return (
    <section id="pricing" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24">
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading kicker={t("মূল্য", "Price")} title={t("প্রাইসিং", "Pricing")}>
          <p>{t("দুটি স্পষ্ট প্যাকেজ। লুকানো ইউজার-কাউন্ট বা ফি নেই।", "Two clear packages. No hidden user counts or fees.")}</p>
        </SectionHeading>

        <div className="mt-10 grid items-stretch gap-6 lg:grid-cols-2">
          <article className={`${card} relative flex flex-col border-2 border-emerald p-6 shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_20px_50px_rgba(15,118,110,0.22)] sm:p-8`}>
            <p className="absolute -top-3 left-6 inline-flex min-h-7 items-center rounded-full bg-emerald px-3 text-xs font-semibold text-white">
              {t("সীমিত পাইলট অফার", "Limited pilot offer")}
            </p>
            <h3 className="text-xl font-semibold leading-8">{t("পাইলট প্যাকেজ (প্রথম ৩টি স্টোরের জন্য)", "Pilot package (first 3 stores)")}</h3>
            <p className="mt-4">
              <span className="font-numeric text-4xl font-semibold tracking-tight tabular-nums">৳5,000</span>
              <span className="text-muted"> / {t("এককালীন", "one-time")}</span>
            </p>
            <p className="mt-1 text-sm text-muted">{t("৩০ দিনের পূর্ণ সেটআপ ও ট্রায়াল", "30 days of full setup and trial")}</p>
            <p className="mt-4 rounded-xl bg-[#E8F6F1] px-3 py-2.5 text-sm font-semibold leading-6 text-emerald">
              {t("এই ৩০ দিনে মাসিক ফি নেই — সেটআপ ও ট্রায়াল এককালীন", "No monthly fee for these 30 days. Setup and trial are one-time.")}
            </p>
            <ul className="mt-6 space-y-3 text-sm leading-6">
              {pilotBullets.map((item, index) => (
                <Bullet key={item}>{t(item, pilotBulletsEn[index] ?? item)}</Bullet>
              ))}
            </ul>
            <OpenDemoButton className={`${primaryBtn} mt-8 w-full`}>{t("পাইলট স্লট বুক করুন", "Book a pilot slot")}</OpenDemoButton>
          </article>

          <article className={`${card} flex flex-col p-6 sm:p-8`}>
            <h3 className="text-xl font-semibold leading-8">{t("স্ট্যান্ডার্ড প্ল্যান", "Standard plan")}</h3>
            <p className="mt-4">
              <span className="font-numeric text-4xl font-semibold tracking-tight tabular-nums">৳12,000</span>
              <span className="text-muted"> {t("সেটআপ", "setup")}</span>
            </p>
            <p className="mt-1 text-muted">
              + <span className="font-numeric font-semibold tabular-nums text-ink">৳5,000</span> / {t("মাস", "month")}
            </p>
            <ul className="mt-6 space-y-3 text-sm leading-6">
              {standardBullets.map((item, index) => (
                <Bullet key={item}>{t(item, standardBulletsEn[index] ?? item)}</Bullet>
              ))}
            </ul>
            <OpenDemoButton className={`${secondaryBtn} mt-8 w-full`}>{t("ডেমো রিকোয়েস্ট করুন", "Request a demo")}</OpenDemoButton>
          </article>
        </div>

        <p className="mt-6 max-w-3xl text-sm leading-7 text-muted">{t(pricingNote, pricingNoteEn)}</p>
      </div>
    </section>
  );
}

function Bullet({ children }: { children: string }) {
  return (
    <li className="flex gap-3">
      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald" aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}
