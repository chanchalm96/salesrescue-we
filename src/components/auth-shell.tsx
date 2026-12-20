"use client";

import { LogoMark } from "@/components/logo";
import { PagePrefs } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import { useT } from "@/lib/site-prefs";
import { card } from "@/lib/ui";
import { MessageSquare, ShieldCheck, Wallet } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

const protections = [
  {
    title: ["অসম্পূর্ণ চেকআউট রিকভারি", "Abandoned checkout recovery"],
    body: ["৩০ মিনিটের বাংলা SMS এবং ১-ট্যাপ কল বা WhatsApp ফলো-আপ।", "A Bangla SMS within 30 minutes, plus one-tap call or WhatsApp follow-up."],
    icon: MessageSquare,
  },
  {
    title: ["৫ কুরিয়ার রিস্ক গার্ড", "5-courier risk guard"],
    body: ["যাচাই না হলে আনভেরিফায়েড। নকল ডেলিভারি রেশিও দেখানো হয় না।", "Unverified until checked. We never show fake delivery ratios."],
    icon: ShieldCheck,
  },
  {
    title: ["স্মার্ট আংশিক COD", "Smart partial COD"],
    body: ["ঝুঁকিপূর্ণ নম্বরে bKash বা Nagad অগ্রিম। নিরাপদ নম্বরে ফুল COD।", "bKash or Nagad advance for risky numbers. Full COD for safe ones."],
    icon: Wallet,
  },
] as const;

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <SiteShell>
    <main id="main" className="min-h-screen bg-[#F6F4EE] lg:grid lg:grid-cols-2">
      <section className="sr-app-hide hero-shell relative overflow-hidden text-ivory lg:min-h-screen">
        <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="pointer-events-none absolute -left-16 top-8 h-64 w-64 rounded-full bg-[#10B981]/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute right-0 bottom-0 h-56 w-56 rounded-full bg-[#F59E0B]/10 blur-3xl" aria-hidden="true" />
        <div className="relative flex h-full flex-col px-5 py-6 sm:px-10 lg:px-12 lg:py-10">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="inline-flex w-fit items-center gap-2">
              <LogoMark className="h-9 w-9 shrink-0" tone="light" />
              <span className="font-numeric text-[15px] font-semibold tracking-tight">SalesRescue</span>
            </Link>
            <PagePrefs />
          </div>
          <div className="mt-8 w-full lg:mx-auto lg:my-auto lg:max-w-xl lg:pb-16">
            <p className="inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1 text-sm font-medium">{t("স্টোর ড্যাশবোর্ড", "Store dashboard")}</p>
            <h2 className="mt-4 text-2xl font-semibold leading-snug tracking-tight text-balance text-white sm:text-4xl sm:leading-[1.2]">
              {t("অসম্পূর্ণ অর্ডার ফিরিয়ে আনুন,", "Recover abandoned orders,")}{" "}
              {t("", "stop ")}
              <span className="bg-gradient-to-r from-[#34D399] to-[#FBBF24] bg-clip-text text-transparent">{t("ফেক COD রিটার্ন", "fake COD returns")}</span>
              {t(" থামান।", ".")}
            </h2>
            <ul className="mt-6 grid gap-3">
              {protections.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title[1]} className="flex gap-3 rounded-2xl border border-white/10 bg-white/6 px-3 py-3 backdrop-blur-md">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#34D399]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-white">{t(item.title[0], item.title[1])}</span>
                      <span className="mt-1 block text-sm leading-6 text-ivory/70">{t(item.body[0], item.body[1])}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
      <section className="sr-app-auth flex items-center px-4 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="mx-auto w-full max-w-md">
          <div className="sr-app-only mb-8 items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <LogoMark className="sr-logo-ink h-9 w-9 shrink-0" />
              <LogoMark className="sr-logo-light h-9 w-9 shrink-0" tone="light" />
              <span className="font-numeric text-[15px] font-semibold tracking-tight text-ink">SalesRescue</span>
            </span>
            <PagePrefs />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">{title}</h1>
          <p className="mt-2 text-base leading-7 text-muted">{subtitle}</p>
          <div className={`${card} mt-6 p-5 sm:p-7`}>{children}</div>
        </div>
      </section>
    </main>
    </SiteShell>
  );
}
