"use client";

import { SectionHeading } from "@/components/section-heading";
import { useT } from "@/lib/site-prefs";
import { ArrowRight, MessageSquareText, PackageCheck, ShieldCheck, ShoppingCart, Truck, Wallet } from "lucide-react";

const STEPS = [
  {
    icon: ShoppingCart,
    title: "অর্ডার ধরা",
    titleEn: "Catch the order",
    body: "সাইট, Facebook পেজ বা Messenger, যেখান থেকেই আসুক, নম্বর লেখামাত্র লিড ধরা পড়ে।",
    bodyEn: "Website, Facebook page or Messenger: the lead is caught as soon as a number is typed.",
  },
  {
    icon: ShieldCheck,
    title: "ঝুঁকি চেক",
    titleEn: "Risk check",
    body: "৫ কুরিয়ারের হিস্ট্রি দেখে ঝুঁকিপূর্ণ অর্ডারে অগ্রিম বা OTP, ফেক নম্বর ব্লক।",
    bodyEn: "History across 5 couriers; advance or OTP on risky orders, fake numbers blocked.",
  },
  {
    icon: MessageSquareText,
    title: "রিকভারি SMS",
    titleEn: "Recovery SMS",
    body: "অর্ডার শেষ না করলে বাংলা SMS আর কল-লিস্ট, হারানো বিক্রি ফেরত আসে।",
    bodyEn: "Unfinished orders get a Bangla SMS and land on your call list, so lost sales come back.",
  },
  {
    icon: Truck,
    title: "কুরিয়ার বুকিং",
    titleEn: "Courier booking",
    body: "কনফার্ম হলেই এক ক্লিকে Steadfast, Pathao বা Carrybee-তে পার্সেল, লেবেল প্রিন্ট।",
    bodyEn: "Once confirmed, one click books Steadfast, Pathao or Carrybee and prints the label.",
  },
  {
    icon: PackageCheck,
    title: "ডেলিভারি ফলো-আপ",
    titleEn: "Delivery follow-up",
    body: "ক্রেতা ট্র্যাকিং লিংক পান, ডেলিভারিতে সমস্যা হলে নিজে থেকেই SMS যায়।",
    bodyEn: "Buyers get a tracking link, and a delivery problem sends an SMS by itself.",
  },
  {
    icon: Wallet,
    title: "COD টাকার হিসাব",
    titleEn: "COD money",
    body: "কোন পার্সেলের টাকা পেলেন, কত বাকি, মাস শেষে আসল লাভ কত।",
    bodyEn: "Which parcels have paid, what's still due, and your real profit for the month.",
  },
];

/** The whole order journey in one strip: the reason to use one tool instead of five. */
export function OrderLoop() {
  const t = useT();
  return (
    <section id="loop" aria-labelledby="loop-title" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading titleId="loop-title" title={t("অর্ডার আসা থেকে টাকা হাতে পাওয়া পর্যন্ত, এক জায়গায়", "From order to cash in hand, in one place")}>
          <p>
            {t(
              "আলাদা ফ্রড চেকার, SMS প্যানেল, কুরিয়ার প্যানেল আর খাতা লাগবে না। যেকোনো সাইট, যেকোনো পেজ থেকে আসা অর্ডার একই পথে চলে।",
              "No separate fraud checker, SMS panel, courier panel and notebook. Orders from any site or page follow the same path.",
            )}
          </p>
        </SectionHeading>
        <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:gap-2">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <li key={step.title} className="relative flex lg:flex-col">
                <div className="flex w-full items-start gap-3 rounded-2xl border border-line bg-white p-4 lg:flex-col lg:gap-3 lg:p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-safe/12 text-safe" aria-hidden="true">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-numeric text-xs font-semibold text-muted">
                      {t(`ধাপ ${"১২৩৪৫৬"[index]}`, `Step ${index + 1}`)}
                    </p>
                    <h3 className="mt-0.5 text-[15px] font-semibold leading-6 text-ink">{t(step.title, step.titleEn)}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted">{t(step.body, step.bodyEn)}</p>
                  </div>
                </div>
                {index < STEPS.length - 1 ? (
                  <ArrowRight
                    className="absolute top-1/2 -right-2.5 z-10 hidden h-4 w-4 -translate-y-1/2 rounded-full bg-white text-safe lg:block"
                    aria-hidden="true"
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
