"use client";

import { SampleBadge } from "@/components/sample-badge";
import { SectionHeading } from "@/components/section-heading";
import { courierColor } from "@/lib/brands";
import { platforms } from "@/lib/content";
import { formatTaka } from "@/lib/format";
import { courierPercent, profileForPhone } from "@/lib/risk";
import { useT } from "@/lib/site-prefs";
import { card } from "@/lib/ui";

const sampleProfile = profileForPhone("01711-000111");
const sampleCouriers = sampleProfile.ok ? sampleProfile.profile.couriers : [];

const platformColor: Record<(typeof platforms)[number], string> = {
  WooCommerce: "#7F54B3",
  Shopify: "#95BF47",
  "Custom Website": "#10B981",
  "Facebook Page": "#1877F2",
};

export function FeatureBento() {
  const t = useT();
  return (
    <section id="features" className="scroll-mt-24 bg-[#F6F4EE] px-4 py-16 sm:px-6 sm:py-24">
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          title={t("এক ড্যাশবোর্ডে পাঁচটা কাজ", "Five jobs, one dashboard")}
        >
          <p>
            {t(
              "রিকভারি, কুরিয়ার চেক, আংশিক COD, ডুপ্লিকেট ব্লক আর সব প্ল্যাটফর্ম। আলাদা টুল কিনতে হয় না। কার্ডের অঙ্কগুলো নমুনা।",
              "Recovery, courier checks, partial COD, duplicate blocking and every platform. No separate tools. Figures in the cards are samples.",
            )}
          </p>
        </SectionHeading>

        <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <article className={`${card} overflow-hidden p-6 sm:p-7 lg:col-span-7`}>
            <CardTitle index="01" title={t("অসম্পূর্ণ চেকআউট ও লিড রিকভারি", "Abandoned checkout & lead recovery")} />
            <p className="mt-3 max-w-xl text-sm leading-7 text-muted sm:text-base">
              {t("৩০ মিনিটের বাংলা SMS + ১-ট্যাপ কল/WhatsApp", "Bangla SMS after 30 minutes + 1-tap call/WhatsApp")}
            </p>
            <div className="mt-6 rounded-2xl border border-line bg-[#F4F7F6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1 text-[13px] font-semibold text-ivory">
                  <span className="font-numeric tabular-nums">30:00</span>
                  {t("টাইমার", "timer")}
                </span>
                <SampleBadge />
              </div>
              <div className="mt-4 max-w-md rounded-2xl rounded-bl-md bg-white px-4 py-3 shadow-[0_8px_20px_rgba(7,30,23,0.06)]">
                <p className="text-xs font-semibold text-emerald">SalesRescue SMS</p>
                <p className="mt-1 text-[15px] leading-7">
                  {t("আপনার কার্টে", "Your")} <span className="font-numeric font-semibold tabular-nums">{formatTaka(2450)}</span>{" "}
                  {t("এর অর্ডার অসম্পূর্ণ আছে। এক ট্যাপে শেষ করুন।", "order is still waiting in your cart. Finish it in one tap.")}
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[13px] font-semibold">
                <span className="rounded-full border border-line bg-white px-3 py-1.5">{t("কল", "Call")}</span>
                <span className="rounded-full border border-[#25D366]/40 bg-[#E9F9EF] px-3 py-1.5 text-[#128C4A]">WhatsApp</span>
              </div>
            </div>
          </article>

          <article className={`${card} p-6 sm:p-7 lg:col-span-5`}>
            <CardTitle index="02" title={t("৫-কুরিয়ার ডেলিভারি রেশিও গার্ড", "5-courier delivery ratio guard")} />
            <p className="mt-3 text-sm leading-7 text-muted">Steadfast, Pathao, RedX, Paperfly, Carrybee</p>
            <div className="mt-5">
              <SampleBadge />
              <ul className="mt-3 space-y-2.5">
                {sampleCouriers.map((courier) => {
                  const percent = courierPercent(courier);
                  const color = courierColor[courier.name];
                  return (
                    <li key={courier.name} className="grid grid-cols-[5.5rem_minmax(0,1fr)_2.5rem] items-center gap-2">
                      <span className="flex items-center gap-1.5 font-numeric text-[13px] font-semibold">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                        {courier.name}
                      </span>
                      <span className="h-1.5 overflow-hidden rounded-full bg-[#F3F1EA]">
                        <span className="block h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: color }} />
                      </span>
                      <span className="font-numeric text-[13px] font-semibold tabular-nums">{percent}%</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </article>

          <article className={`${card} p-6 sm:p-7 lg:col-span-4`}>
            <CardTitle index="03" title={t("স্মার্ট আংশিক COD", "Smart partial COD")} />
            <p className="mt-3 text-sm leading-7 text-muted">
              {t(
                "ভালো কাস্টমারকে বিরক্ত না করে শুধু ঝুঁকিপূর্ণ অর্ডারে ৳৭০/৳১৩০ অগ্রিম",
                "A ৳70/৳130 advance on risky orders only, without bothering good customers",
              )}
            </p>
            <div className="mt-5 space-y-2 text-sm">
              <SampleBadge />
              <div className="rounded-xl border border-line bg-ivory p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[13px] font-semibold text-muted">{t("আংশিক COD", "Partial COD")}</span>
                  <span className="relative h-6 w-11 rounded-full bg-emerald" aria-hidden="true">
                    <span className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full bg-white" />
                  </span>
                </div>
                <p className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2">
                  <span>{t("ভালো রেশিও · ঢাকা", "Good ratio · Dhaka")}</span>
                  <span className="font-numeric font-semibold">Full COD</span>
                </p>
                <p className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[#FDECEC] px-3 py-2">
                  <span>{t("ঝুঁকিপূর্ণ", "Risky")}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E2136E] px-2.5 py-1 text-[13px] font-semibold text-white">
                    bKash <span className="font-numeric tabular-nums">৳130</span>
                  </span>
                </p>
              </div>
            </div>
          </article>

          <article className={`${card} p-6 sm:p-7 lg:col-span-4`}>
            <CardTitle index="04" title={t("ফেক ও ডুপ্লিকেট অর্ডার ব্লকার", "Fake & duplicate order blocker")} />
            <p className="mt-3 text-sm leading-7 text-muted">{t("বাংলা-ইংরেজি ডিজিট নর্মালাইজেশনসহ", "With Bangla/English digit normalization")}</p>
            <div className="mt-5 rounded-xl border border-[#F0C4C4] bg-[#FFF8F8] p-4">
              <SampleBadge />
              <p className="mt-4 inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-[#F0C4C4] bg-white px-3 py-2 text-sm font-semibold">
                <span className="font-numeric tabular-nums">০১৭১১...</span>
                <span aria-hidden="true">→</span>
                <span className="text-danger">{t("ডুপ্লিকেট ব্লকড", "Duplicate blocked")}</span>
              </p>
              <p className="mt-3 text-[13px] leading-5 text-muted">
                {t(
                  "একই নম্বর বাংলা বা ইংরেজি অঙ্কে এলেও আলাদা অর্ডার হিসেবে গণনা হয় না।",
                  "The same number in Bangla or English digits is not counted as a separate order.",
                )}
              </p>
            </div>
          </article>

          <article className={`${card} p-6 sm:p-7 lg:col-span-4`}>
            <CardTitle index="05" title={t("সব প্ল্যাটফর্মে চলে", "Works on every platform")} />
            <p className="mt-3 text-sm leading-7 text-muted">
              {t("WooCommerce, Shopify, কাস্টম সাইট ও Facebook পেজ", "WooCommerce, Shopify, custom sites and Facebook pages")}
            </p>
            <div className="relative mt-5 rounded-xl border border-line bg-ivory p-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ink font-numeric text-[13px] font-bold text-ivory">
                SR
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-2">
                {platforms.map((platform) => (
                  <li
                    key={platform}
                    className="flex items-center gap-2 rounded-lg border border-line bg-white px-2 py-2 text-[13px] font-semibold"
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: platformColor[platform] }} aria-hidden="true" />
                    <span className="font-numeric">{platform}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

function CardTitle({ index, title }: { index: string; title: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="font-numeric text-sm font-semibold text-emerald">{index}</span>
      <h3 className="text-lg font-semibold leading-7">{title}</h3>
    </div>
  );
}
