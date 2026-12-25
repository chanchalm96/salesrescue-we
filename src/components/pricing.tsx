"use client";

import { SectionHeading } from "@/components/section-heading";
import { courierLimitText, FEATURE_LABELS, FEATURE_ORDER, HOMEPAGE_PLANS, leadLimitText, TRIAL_SUMMARY } from "@/lib/plan-copy";
import { useSiteLocale, useT } from "@/lib/site-prefs";
import { card, primaryBtn, secondaryBtn } from "@/lib/ui";
import { Check, Minus, Sparkles } from "lucide-react";
import { useState } from "react";

export function Pricing() {
  const t = useT();
  const bn = useSiteLocale() !== "en";
  const [yearly, setYearly] = useState(false);
  return (
    <section id="pricing" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24">
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading title={t("প্রাইসিং", "Pricing")}>
          <p>
            {t(
              "১৪ দিন ফ্রি ব্যবহার করুন, তারপর দোকানের মাপ বুঝে প্যাকেজ নিন। সেটআপ ফি বা লুকানো খরচ নেই, যেকোনো সময় বদলাতে পারবেন।",
              "Use it free for 14 days, then pick the plan that fits your shop. No setup fee, no hidden costs, change any time.",
            )}
          </p>
        </SectionHeading>

        <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-emerald/30 bg-emerald/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="min-w-0">
            <p className="font-semibold text-ink">{t("১৪ দিনের ফ্রি ট্রায়াল, কার্ড লাগবে না", "14-day free trial, no card needed")}</p>
            <p className="mt-1 text-sm leading-6 text-muted">
              {t("সব ফিচার চালু থাকবে", "Every feature on")} · {leadLimitText(TRIAL_SUMMARY, bn, true)} · {courierLimitText(TRIAL_SUMMARY, bn)}
            </p>
          </div>
          <a href="/signup" className={`${primaryBtn} shrink-0`}>
            {t("ফ্রি শুরু করুন", "Start free")}
          </a>
        </div>

        <div className="mt-8 flex justify-center">
          <div className="inline-flex rounded-full border border-line bg-white p-1" role="group" aria-label={t("পেমেন্টের মেয়াদ", "Billing period")}>
            {[false, true].map((option) => (
              <button
                key={String(option)}
                type="button"
                aria-pressed={yearly === option}
                onClick={() => setYearly(option)}
                className={`min-h-10 rounded-full px-4 text-sm font-semibold ${yearly === option ? "bg-ink text-ivory" : "text-muted"}`}
              >
                {option ? (
                  <>
                    {t("বাৎসরিক", "Yearly")}{" "}
                    <span className={yearly ? "text-[#6EE7B7]" : "text-emerald"}>{t("· ২ মাস ফ্রি", "· 2 months free")}</span>
                  </>
                ) : (
                  t("মাসিক", "Monthly")
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid items-stretch gap-6 md:grid-cols-2 xl:grid-cols-4">
          {HOMEPAGE_PLANS.map((plan) => (
            <article
              key={plan.key}
              className={`${card} relative flex flex-col p-6 sm:p-7 ${plan.popular ? "border-2 border-emerald shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_20px_50px_rgba(15,118,110,0.22)]" : ""}`}
            >
              {plan.popular ? (
                <p className="absolute -top-3 left-6 inline-flex min-h-7 items-center gap-1 rounded-full bg-emerald px-3 text-[13px] font-semibold text-white">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("সবচেয়ে জনপ্রিয়", "Most popular")}
                </p>
              ) : null}
              <h3 className="text-xl font-semibold leading-8">{bn ? plan.nameBn : plan.nameEn}</h3>
              <p className="text-sm text-muted">{bn ? plan.taglineBn : plan.taglineEn}</p>
              <p className="mt-4">
                <span className="font-numeric text-4xl font-semibold tracking-tight tabular-nums">
                  ৳{(yearly ? Math.round((plan.price * 10) / 12) : plan.price).toLocaleString("en-US")}
                </span>
                <span className="text-muted"> / {t("মাস", "month")}</span>
              </p>
              <p className="mt-1 min-h-5 text-[13px] text-muted">
                {yearly
                  ? t(
                      `বছরে একসাথে ৳${(plan.price * 10).toLocaleString("en-US")}, ৳${(plan.price * 2).toLocaleString("en-US")} সাশ্রয়`,
                      `৳${(plan.price * 10).toLocaleString("en-US")} billed yearly, save ৳${(plan.price * 2).toLocaleString("en-US")}`,
                    )
                  : t("bKash বা Nagad-এ পেমেন্ট", "Pay with bKash or Nagad")}
              </p>
              <ul className="mt-6 space-y-3 text-sm leading-6">
                <Bullet on>{leadLimitText(plan, bn)}</Bullet>
                <Bullet on>{courierLimitText(plan, bn)}</Bullet>
                <Bullet on>{t("অসম্পূর্ণ অর্ডারে অটো বাংলা SMS", "Automatic Bangla SMS on abandoned orders")}</Bullet>
                <Bullet on>{t("আংশিক COD ও ব্লকলিস্ট", "Partial COD and blocklist")}</Bullet>
                <Bullet on>{t("কল ট্র্যাকিং, কলব্যাক রিমাইন্ডার ও WhatsApp টেমপ্লেট", "Call tracking, callback reminders and WhatsApp templates")}</Bullet>
                <Bullet on>{t("Steadfast, Pathao বা Carrybee-তে অটো পার্সেল বুকিং, লেবেল প্রিন্ট ও ডেলিভারি ট্র্যাকিং", "Automatic Steadfast, Pathao or Carrybee booking, label printing and delivery tracking")}</Bullet>
                <Bullet on>{t("নতুন বা ঝুঁকির নম্বরে SMS কোড দিয়ে যাচাই", "SMS code check for new or risky numbers")}</Bullet>
                <Bullet on>{t("COD টাকার হিসাব, পেমেন্টের খাতা ও মাসের আসল লাভ", "COD money tracking, payout record and real monthly profit")}</Bullet>
                <Bullet on>{t("Android অ্যাপ, নতুন অর্ডারে সাথে সাথে নোটিফিকেশন", "Android app with instant new-order notifications")}</Bullet>
                <Bullet on>{t("রেডি ল্যান্ডিং পেজ, ১২টা ডিজাইন", "Ready landing pages, 12 designs")}</Bullet>
                {FEATURE_ORDER.map((feature) => (
                  <Bullet key={feature} on={plan.features.includes(feature)}>
                    {bn ? FEATURE_LABELS[feature].bn : FEATURE_LABELS[feature].en}
                  </Bullet>
                ))}
                {plan.extraBn ? <Bullet on>{bn ? plan.extraBn : (plan.extraEn ?? plan.extraBn)}</Bullet> : null}
              </ul>
              <a href="/signup" className={`${plan.popular ? primaryBtn : secondaryBtn} mt-auto w-full`} style={{ marginTop: "2rem" }}>
                {t("১৪ দিন ফ্রি শুরু করুন", "Start 14-day free trial")}
              </a>
            </article>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-muted">
          {t("শীঘ্রই আসছে, সব প্যাকেজে: Messenger আর WhatsApp ইনবক্স থেকে অটো লিড।", "Coming soon on every plan: automatic leads from your Messenger and WhatsApp inbox.")}
        </p>

        <p className="mt-6 max-w-3xl text-sm leading-7 text-muted">
          {t(
            "SMS পাঠানো হয় আপনার নিজের SMS গেটওয়ে থেকে, তাই SMS খরচ আলাদা (সাধারণত প্রতি SMS ২৫–৬০ পয়সা)। লিড সীমা শেষ হলেও লিড জমা হতে থাকবে, শুধু সেই লিডে SMS যাবে না। বাৎসরিক নিলে ১২ মাস চলবে ১০ মাসের দামে।",
            "SMS goes out through your own SMS gateway, so SMS cost is separate (usually 25–60 paisa each). Past the lead limit, leads are still saved; they just get no SMS. Yearly gives you 12 months for the price of 10.",
          )}
        </p>
      </div>
    </section>
  );
}

function Bullet({ children, on }: { children: string; on: boolean }) {
  const Icon = on ? Check : Minus;
  return (
    <li className={`flex gap-3 ${on ? "" : "text-muted/70"}`}>
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${on ? "text-emerald" : ""}`} aria-hidden="true" />
      <span className={on ? "" : "line-through decoration-1"}>{children}</span>
    </li>
  );
}
