"use client";

import { SectionHeading } from "@/components/section-heading";
import { courierLimitText, FEATURE_LABELS, FEATURE_ORDER, HOMEPAGE_PLANS, leadLimitText, TRIAL_SUMMARY } from "@/lib/plan-copy";
import { useSiteLocale, useT } from "@/lib/site-prefs";
import { card, primaryBtn, secondaryBtn } from "@/lib/ui";
import { Check, ChevronDown, Minus, Sparkles } from "lucide-react";
import { useState } from "react";

export function Pricing() {
  const t = useT();
  const bn = useSiteLocale() !== "en";
  const [yearly, setYearly] = useState(false);
  const [compare, setCompare] = useState(false);
  return (
    <section id="pricing" className="scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16">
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

        <div className="mt-8 grid items-stretch gap-6 lg:grid-cols-3">
          {HOMEPAGE_PLANS.map((plan, index) => (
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
                <Bullet on strong>{leadLimitText(plan, bn)}</Bullet>
                <Bullet on strong>{courierLimitText(plan, bn)}</Bullet>
              </ul>
              <p className="mt-5 border-t border-line pt-4 text-[13px] font-semibold text-emerald">
                {index === 0
                  ? t("সব মূল সুবিধা, সাথে:", "All core features, plus:")
                  : t(`${HOMEPAGE_PLANS[index - 1].nameBn}-এর সব, সাথে:`, `Everything in ${HOMEPAGE_PLANS[index - 1].nameEn}, plus:`)}
              </p>
              <ul className="mt-3 space-y-3 text-sm leading-6">
                {FEATURE_ORDER.filter((f) => plan.features.includes(f) && !(index > 0 && HOMEPAGE_PLANS[index - 1].features.includes(f))).map((feature) => (
                  <Bullet key={feature} on>
                    {bn ? FEATURE_LABELS[feature].bn : FEATURE_LABELS[feature].en}
                  </Bullet>
                ))}
                {plan.extraBn ? <Bullet on>{bn ? plan.extraBn : (plan.extraEn ?? plan.extraBn)}</Bullet> : null}
              </ul>
              <div className="mt-auto pt-8">
                <a href="/signup" className={`${plan.popular ? primaryBtn : secondaryBtn} w-full`}>
                  {t("১৪ দিন ফ্রি শুরু করুন", "Start 14-day free trial")}
                </a>
              </div>
            </article>
          ))}
        </div>
        <div className={`${card} mt-6 p-6 sm:p-7`}>
          <h3 className="text-lg font-semibold leading-7">{t("সব প্যাকেজে যা থাকে", "On every plan")}</h3>
          <ul className="mt-4 grid gap-x-6 gap-y-3 text-sm leading-6 sm:grid-cols-2 lg:grid-cols-3">
            {CORE.map((item) => (
              <Bullet key={item.en} on>
                {t(item.bn, item.en)}
              </Bullet>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setCompare((v) => !v)}
            aria-expanded={compare}
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald hover:underline"
          >
            {compare ? t("তুলনা বন্ধ করুন", "Hide comparison") : t("সব প্যাকেজ পাশাপাশি মিলিয়ে দেখুন", "Compare all plans side by side")}
            <ChevronDown className={`h-4 w-4 transition ${compare ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
          {compare ? (
            <div className="-mx-6 mt-4 overflow-x-auto px-6 sm:-mx-7 sm:px-7">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className="py-3 pr-3 font-semibold text-muted">{t("সুবিধা", "Feature")}</th>
                    {HOMEPAGE_PLANS.map((plan) => (
                      <th key={plan.key} className={`px-2 py-3 text-center font-semibold ${plan.popular ? "text-emerald" : ""}`}>
                        {bn ? plan.nameBn : plan.nameEn}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-line">
                    <td className="py-3 pr-3">{t("মাসিক দাম", "Monthly price")}</td>
                    {HOMEPAGE_PLANS.map((plan) => (
                      <td key={plan.key} className="px-2 py-3 text-center font-numeric font-semibold">৳{plan.price.toLocaleString("en-US")}</td>
                    ))}
                  </tr>
                  <tr className="border-b border-line">
                    <td className="py-3 pr-3">{t("মাসে লিড", "Leads a month")}</td>
                    {HOMEPAGE_PLANS.map((plan) => (
                      <td key={plan.key} className="px-2 py-3 text-center font-numeric">
                        {plan.leadLimit === null ? t("আনলিমিটেড", "Unlimited") : plan.leadLimit.toLocaleString(bn ? "bn-BD" : "en-US")}
                      </td>
                    ))}
                  </tr>
                  <tr className="border-b border-line">
                    <td className="py-3 pr-3">{t("দিনে কুরিয়ার চেক", "Courier checks a day")}</td>
                    {HOMEPAGE_PLANS.map((plan) => (
                      <td key={plan.key} className="px-2 py-3 text-center font-numeric">{plan.courierChecksDay.toLocaleString(bn ? "bn-BD" : "en-US")}</td>
                    ))}
                  </tr>
                  <tr className="border-b border-line">
                    <td className="py-3 pr-3">{t("সব মূল সুবিধা (ওপরের লিস্ট)", "All core features (list above)")}</td>
                    {HOMEPAGE_PLANS.map((plan) => (
                      <td key={plan.key} className="px-2 py-3 text-center"><Mark on /></td>
                    ))}
                  </tr>
                  {FEATURE_ORDER.map((feature) => (
                    <tr key={feature} className="border-b border-line">
                      <td className="py-3 pr-3">{bn ? FEATURE_LABELS[feature].bn : FEATURE_LABELS[feature].en}</td>
                      {HOMEPAGE_PLANS.map((plan) => (
                        <td key={plan.key} className="px-2 py-3 text-center"><Mark on={plan.features.includes(feature)} /></td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <td className="py-3 pr-3">{t("অগ্রাধিকার সাপোর্ট ও সেটআপে সাহায্য", "Priority support and setup help")}</td>
                    {HOMEPAGE_PLANS.map((plan) => (
                      <td key={plan.key} className="px-2 py-3 text-center"><Mark on={Boolean(plan.extraBn)} /></td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          ) : null}
        </div>

        <p className="mt-6 text-center text-sm text-muted">
          {t("সব প্যাকেজে: Facebook পেজের Messenger থেকে অটো লিড আর অটো-রিপ্লাই। WhatsApp ইনবক্স শীঘ্রই আসছে।", "On every plan: automatic leads and auto-replies from your Facebook page's Messenger. WhatsApp inbox is coming soon.")}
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

function Mark({ on }: { on: boolean }) {
  return on ? (
    <Check className="mx-auto h-4 w-4 text-emerald" aria-label="✓" />
  ) : (
    <Minus className="mx-auto h-4 w-4 text-muted/60" aria-label="—" />
  );
}

const CORE = [
  { bn: "অসম্পূর্ণ অর্ডারে অটো বাংলা SMS", en: "Automatic Bangla SMS on abandoned orders" },
  { bn: "আংশিক COD ও ব্লকলিস্ট", en: "Partial COD and blocklist" },
  { bn: "কল ট্র্যাকিং, কলব্যাক রিমাইন্ডার ও WhatsApp টেমপ্লেট", en: "Call tracking, callback reminders and WhatsApp templates" },
  { bn: "Steadfast, Pathao বা Carrybee-তে অটো পার্সেল বুকিং, লেবেল প্রিন্ট ও ডেলিভারি ট্র্যাকিং", en: "Automatic Steadfast, Pathao or Carrybee booking, label printing and delivery tracking" },
  { bn: "নতুন বা ঝুঁকির নম্বরে SMS কোড দিয়ে যাচাই", en: "SMS code check for new or risky numbers" },
  { bn: "COD টাকার হিসাব, পেমেন্টের খাতা ও মাসের আসল লাভ", en: "COD money tracking, payout record and real monthly profit" },
  { bn: "Android অ্যাপ, নতুন অর্ডারে সাথে সাথে নোটিফিকেশন", en: "Android app with instant new-order notifications" },
  { bn: "রেডি ল্যান্ডিং পেজ, ১২টা ডিজাইন", en: "Ready landing pages, 12 designs" },
  { bn: "স্টকের হিসাব ও কাস্টমারের পুরো ইতিহাস", en: "Stock tracking and full customer history" },
];

function Bullet({ children, on, strong }: { children: string; on: boolean; strong?: boolean }) {
  const Icon = on ? Check : Minus;
  return (
    <li className={`flex gap-3 ${on ? "" : "text-muted/70"}`}>
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${on ? "text-emerald" : ""}`} aria-hidden="true" />
      <span className={`${on ? "" : "line-through decoration-1"} ${strong ? "font-semibold" : ""}`}>{children}</span>
    </li>
  );
}
