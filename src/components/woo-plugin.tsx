"use client";

import { SectionHeading } from "@/components/section-heading";
import { useT } from "@/lib/site-prefs";
import { primaryBtn, secondaryBtn } from "@/lib/ui";
import { Check, Download, ShieldCheck } from "lucide-react";

const FEATURES = [
  { bn: "অসম্পূর্ণ অর্ডার ধরা", en: "Abandoned checkout capture", noteBn: "নম্বর লিখে চলে গেলেই লিড", noteEn: "A lead as soon as they leave" },
  { bn: "অর্ডারের আগে কুরিয়ার রিস্ক চেক", en: "Courier risk check before the order", noteBn: "সব কুরিয়ারের রেশিও এক সেকেন্ডে", noteEn: "Every courier's ratio in a second" },
  { bn: "ব্লকলিস্টের নম্বর আটকানো", en: "Block listed numbers", noteBn: "ফেক কাস্টমার অর্ডারই দিতে পারবে না", noteEn: "Fake buyers can't place the order" },
  { bn: "ঝুঁকির নম্বরে অগ্রিম TrxID", en: "Advance TrxID for risky numbers", noteBn: "চেকআউটেই bKash/Nagad অগ্রিম", noteEn: "bKash/Nagad advance right at checkout" },
  { bn: "অর্ডার সিঙ্ক", en: "Order sync", noteBn: "অর্ডার হলে আর রিকভারি SMS যায় না", noteEn: "No recovery SMS once they order" },
  { bn: "লিড থেকে এক চাপে Woo অর্ডার", en: "One-tap Woo order from a lead", noteBn: "কল করে কনফার্ম হলেই সাইটে অর্ডার তৈরি", noteEn: "The order is created on your site once a call confirms it" },
  { bn: "অর্ডার তালিকায় রিস্ক ব্যাজ", en: "Risk badge in your orders list", noteBn: "প্যানেলের সাথে নিজে থেকে আপডেট", noteEn: "Updates itself from your panel" },
];

const STEPS = [
  { bn: "WordPress → Plugins → Add New-এ \"SalesRescue\" লিখে খুঁজুন, Install → Activate চাপুন।", en: "In WordPress go to Plugins → Add New, search \"SalesRescue\", then Install → Activate." },
  { bn: "ফ্রি অ্যাকাউন্ট খুলে কানেকশন হাব থেকে API key কপি করুন।", en: "Open a free account and copy your API key from Connections." },
  { bn: "API key পেস্ট করে Save চাপুন। সংযোগ নিজে থেকেই পরীক্ষা হয়।", en: "Paste your API key and click Save. The connection is checked for you." },
];

/** The WordPress/WooCommerce plugin: the quickest way for most Bangladeshi shops to start. */
export function WooPlugin() {
  const t = useT();
  return (
    <section id="woocommerce" className="scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
        <div>
          <p className="text-sm font-semibold text-[#7F54B3]">{t("WooCommerce শপের জন্য", "For WooCommerce shops")}</p>
          <div className="mt-2">
            <SectionHeading title={t("এক plugin, ৫ মিনিটে সব চালু", "One plugin, everything on in 5 minutes")}>
              <p>
                {t(
                  "কোড লেখা বা স্ক্রিপ্ট বসানোর ঝামেলা নেই। plugin লাগিয়ে API key দিলেই অসম্পূর্ণ অর্ডার, ফেক অর্ডার আর ঝুঁকির COD একসাথে সামলানো শুরু।",
                  "No code and no scripts to paste. Install the plugin, add your API key, and abandoned checkouts, fake orders and risky COD are handled together.",
                )}
              </p>
            </SectionHeading>
          </div>

          <ol className="mt-8 grid gap-4">
            {STEPS.map((step, index) => (
              <li key={step.en} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink font-numeric text-sm font-semibold text-ivory">
                  {t(["১", "২", "৩"][index] ?? "", String(index + 1))}
                </span>
                <p className="pt-1.5 text-[15px] leading-7 text-ink">{t(step.bn, step.en)}</p>
              </li>
            ))}
          </ol>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="/signup" className={primaryBtn}>
              {t("ফ্রি অ্যাকাউন্ট খুলুন", "Open a free account")}
            </a>
            <a href="https://wordpress.org/plugins/salesrescue-for-woocommerce/" target="_blank" rel="noopener" className={`${secondaryBtn} gap-2`}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {t("wordpress.org থেকে নিন", "Get it on wordpress.org")}
            </a>
          </div>
          <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" aria-hidden="true" />
            {t(
              "SalesRescue কোনো কারণে সাড়া না দিলেও অর্ডার আটকায় না, আপনার বিক্রি কখনো থামবে না। WordPress বাংলায় থাকলে plugin বাংলায় চলে।",
              "If SalesRescue doesn't answer for any reason, orders still go through, so sales never stop. The plugin runs in Bangla when WordPress does.",
            )}
          </p>
        </div>

        <div className="rounded-[1.5rem] border border-line bg-white p-2 shadow-[0_24px_60px_rgba(4,21,16,0.10)]">
          <div className="flex items-center gap-2 rounded-t-[1.1rem] border-b border-line px-4 py-3">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F87171]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />
            <span className="ml-2 text-[13px] text-muted">WooCommerce → SalesRescue</span>
          </div>
          <div className="p-4 sm:p-5">
            <div className="flex items-center gap-3 rounded-2xl border border-safe/40 bg-safe/10 px-4 py-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-safe text-white" style={{ color: "#ffffff" }}>
                <Check className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[15px] font-semibold text-ink">{t("যুক্ত আছে: আপনার শপ", "Connected: your shop")}</p>
                <p className="text-[13px] text-muted">{t("সব ফিচার চালু", "All features on")}</p>
              </div>
            </div>
            <ul className="mt-4 grid gap-2">
              {FEATURES.map((item) => (
                <li key={item.en} className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-ink">{t(item.bn, item.en)}</span>
                    <span className="block text-[13px] leading-5 text-muted">{t(item.noteBn, item.noteEn)}</span>
                  </span>
                  <span aria-hidden="true" className="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full bg-safe">
                    <span className="absolute right-0.5 h-5 w-5 rounded-full bg-white shadow" />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
