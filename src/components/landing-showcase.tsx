"use client";

import { SectionHeading } from "@/components/section-heading";
import { LANDING_DESIGNS } from "@/lib/landing/content";
import { useT } from "@/lib/site-prefs";
import { card, primaryBtn } from "@/lib/ui";
import { ArrowUpRight, Check } from "lucide-react";
import Link from "next/link";

const POINTS = [
  { bn: "ছবি, দাম, লেখা নিজের মতো বদলান", en: "Change photos, price and text your way" },
  { bn: "অর্ডারে ঝুঁকি চেক, অগ্রিম আর SMS কোড", en: "Risk check, advance and SMS code on every order" },
  { bn: "নিজের ডোমেইনেও চালানো যায়", en: "Run it on your own domain too" },
  { bn: "কতজন দেখল, কত অর্ডার এলো দেখুন", en: "See views and orders for each page" },
];

/** The ready landing page designs, each opening its live demo. */
export function LandingShowcase() {
  const t = useT();
  return (
    <section id="landing" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24">
      <div className="mx-auto w-full max-w-6xl">
        <p className="text-sm font-semibold text-emerald">{t("ওয়েবসাইট ছাড়াই অর্ডার পেজ", "Order pages without a website")}</p>
        <div className="mt-2">
          <SectionHeading title={t("১২টা তৈরি ল্যান্ডিং পেজ, আপনার পণ্যের জন্য", "12 ready landing pages for your products")}>
            <p>
              {t(
                "একটা ডিজাইন বেছে নিন, নিজের পণ্যের ছবি আর দাম বসান, মিনিটেই Facebook অ্যাডের জন্য অর্ডার পেজ তৈরি। নিচের যেকোনোটায় চাপ দিয়ে ডেমো দেখুন।",
                "Pick a design, add your product photos and price, and your Facebook ad order page is ready in minutes. Tap any design below to see the demo.",
              )}
            </p>
          </SectionHeading>
        </div>
        <ul className="mt-6 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {POINTS.map((p) => (
            <li key={p.en} className="flex items-start gap-2 text-muted">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald" aria-hidden="true" />
              {t(p.bn, p.en)}
            </li>
          ))}
        </ul>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {LANDING_DESIGNS.map((d) => (
            <a key={d.id} href={`/landing-demo/${d.id}`} target="_blank" rel="noopener" className={`${card} group overflow-hidden transition hover:-translate-y-0.5`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/landing-designs/${d.id}.jpg`} alt={t(`${d.name[0]} ডিজাইনের নমুনা`, `${d.name[1]} design sample`)} loading="lazy" width={640} height={480} className="aspect-[4/3] w-full object-cover" />
              <span className="flex items-start justify-between gap-2 p-3 sm:p-4">
                <span className="min-w-0">
                  <span className="block font-semibold leading-6">{t(d.name[0], d.name[1])}</span>
                  <span className="block text-xs leading-5 text-muted">{t(d.category[0], d.category[1])}</span>
                </span>
                <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-muted transition group-hover:text-emerald" aria-hidden="true" />
              </span>
            </a>
          ))}
        </div>
        <div className="mt-8">
          <Link href="/signup" className={primaryBtn}>
            {t("ফ্রি অ্যাকাউন্টে পেজ বানান", "Make a page with a free account")}
          </Link>
        </div>
      </div>
    </section>
  );
}
