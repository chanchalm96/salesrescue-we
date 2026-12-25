"use client";

import { PlatformHub } from "@/components/platform-hub";
import { SampleBadge } from "@/components/sample-badge";
import { SectionHeading } from "@/components/section-heading";
import { courierColor } from "@/lib/brands";
import { formatTaka } from "@/lib/format";
import { courierPercent, profileForPhone } from "@/lib/risk";
import { useT } from "@/lib/site-prefs";
import { card } from "@/lib/ui";

const sampleProfile = profileForPhone("01711-000111");
const sampleCouriers = sampleProfile.ok ? sampleProfile.profile.couriers : [];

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

          <article className={`${card} flex flex-col p-6 sm:p-7 lg:col-span-4`}>
            <CardTitle index="03" title={t("স্মার্ট আংশিক COD", "Smart partial COD")} />
            <p className="mt-3 text-sm leading-7 text-muted">
              {t(
                "ভালো কাস্টমারকে বিরক্ত না করে শুধু ঝুঁকিপূর্ণ অর্ডারে ৳৭০/৳১৩০ অগ্রিম",
                "A ৳70/৳130 advance on risky orders only, without bothering good customers",
              )}
            </p>
            <div className="mt-5 flex flex-1 flex-col gap-2 text-sm">
              <span className="self-start"><SampleBadge /></span>
              <div className="flex flex-1 flex-col justify-center rounded-xl border border-line bg-ivory p-3">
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

          <article className={`${card} flex flex-col p-6 sm:p-7 lg:col-span-4`}>
            <CardTitle index="04" title={t("ফেক ও ডুপ্লিকেট অর্ডার ব্লকার", "Fake & duplicate order blocker")} />
            <p className="mt-3 text-sm leading-7 text-muted">{t("বাংলা-ইংরেজি ডিজিট নর্মালাইজেশনসহ", "With Bangla/English digit normalization")}</p>
            <div className="mt-5 flex flex-1 flex-col justify-center rounded-xl border border-[#F0C4C4] bg-[#FFF8F8] p-4">
              <span className="self-start"><SampleBadge /></span>
              <p className="mt-4 inline-flex max-w-full flex-wrap items-center gap-2 self-start rounded-full border border-[#F0C4C4] bg-white px-3 py-2 text-sm font-semibold">
                <span className="font-numeric tabular-nums">০১৭১১...</span>
                <span aria-hidden="true">→</span>
                <span className="text-danger">{t("ডুপ্লিকেট ব্লকড", "Duplicate blocked")}</span>
              </p>
              <p className="mt-2 inline-flex max-w-full flex-wrap items-center gap-2 self-start rounded-full border border-[#F0C4C4] bg-white px-3 py-2 text-sm font-semibold">
                <span className="font-numeric tabular-nums">০১২৩৪৫</span>
                <span aria-hidden="true">→</span>
                <span className="text-danger">{t("ভুল নম্বর বাদ", "Invalid number skipped")}</span>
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
            <PlatformHub />
          </article>
        </div>

        <div className={`${card} mt-4 p-6 sm:p-7`}>
          <h3 className="text-lg font-semibold leading-7">{t("ড্যাশবোর্ডে আরও যা পাবেন", "Also in the dashboard")}</h3>
          <ul className="mt-5 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {EXTRAS.map((item) => (
              <li key={item.en} className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald" aria-hidden="true" />
                <div>
                  <p className="font-semibold leading-6">{t(item.bn, item.en)}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{t(item.bnText, item.enText)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

const EXTRAS = [
  {
    bn: "রেডি ল্যান্ডিং পেজ, ১২টা ডিজাইন",
    en: "Ready landing pages, 12 designs",
    bnText: "খাবার, পোশাক, গ্যাজেট, গয়না, বিছানার চাদরসহ নানা পণ্যের জন্য তৈরি ডিজাইন। ছবি আর লেখা বদলে মিনিটেই অর্ডার পেজ, অর্ডারে ঝুঁকি চেকও চলে। \"২টা নিলে ৳১০০ ছাড়\" অফার আর দুই ডিজাইনের তুলনাও আছে।",
    enText: "Designs for food, clothing, gadgets, jewellery, bedsheets and more. Change the photos and text and you have an order page in minutes, with the risk check built in. \"Take 2, save ৳100\" offers and a two-design test too.",
  },
  {
    bn: "নিজের ডোমেইনে পেজ",
    en: "Pages on your own domain",
    bnText: "order.myshop.com বা myshop.com, ক্রেতা ঠিকানায় আপনার দোকানের নামই দেখবে। তালা (https) নিজে থেকে বসে যায় (গ্রোথ ও প্রো প্যাকেজে)।",
    enText: "order.myshop.com or myshop.com, so buyers see your shop's name. The https lock is set up for you (Growth and Pro plans).",
  },
  {
    bn: "টিমের জন্য আলাদা লগইন",
    en: "Separate logins for your team",
    bnText: "মডারেটরদের আলাদা অ্যাকাউন্ট দিন, অর্ডার ভাগ করে দিন, কে কত কল আর কনফার্ম করল তার হিসাব দেখুন (গ্রোথ ও প্রো প্যাকেজে)।",
    enText: "Give moderators their own accounts, share out orders, and see how many calls and confirmations each person made (Growth and Pro plans).",
  },
  {
    bn: "Steadfast, Pathao ও Carrybee-এ এক ক্লিকে বুকিং",
    en: "One-click Steadfast, Pathao and Carrybee booking",
    bnText: "কল কনফার্ম হলেই পার্সেল নিজে থেকে বুক, বারকোডসহ লেবেল আর ইনভয়েস এক ক্লিকে প্রিন্ট। কোন জেলায় কোন কুরিয়ারে ডেলিভারি বেশি হয় দেখায়, ফেরত পার্সেল হাতে পেলেন কিনা হিসাব রাখে।",
    enText: "Parcels book themselves when a call is confirmed; barcode labels and invoices print in one click. See which courier delivers best to each district, and track whether returned parcels came back.",
  },
  {
    bn: "নতুন নম্বরে SMS কোডে যাচাই",
    en: "SMS code check for new numbers",
    bnText: "অচেনা বা ঝুঁকির নম্বর থেকে অর্ডার এলে কাস্টমারকে ৬ সংখ্যার কোড দিতে হয়। অন্যের নম্বর দিয়ে ভুয়া অর্ডার আর ঢোকে না।",
    enText: "Orders from unknown or risky numbers need a 6-digit SMS code, so fake orders with someone else's number don't get in.",
  },
  {
    bn: "COD টাকার হিসাব ও আসল লাভ",
    en: "COD money and real profit",
    bnText: "কুরিয়ারের কাছে কত টাকা জমা, কত পার্সেল পথে, আর বিজ্ঞাপন-ফেরত সব বাদ দিয়ে মাসের আসল লাভ। কুরিয়ারের পেমেন্ট ফাইল আপলোড করলেই কোন পার্সেলে কম টাকা এলো দেখায়।",
    enText: "How much the courier is holding, what's on the way, and your real monthly profit after ads and returns. Upload the courier's payout file to see which parcels were paid short.",
  },
  {
    bn: "মোবাইল অ্যাপ ও লাইভ নোটিফিকেশন",
    en: "Mobile app and live notifications",
    bnText: "Android অ্যাপে নতুন বা অসম্পূর্ণ অর্ডার এলেই ফোনে খবর, অ্যাপ বন্ধ থাকলেও।",
    enText: "The Android app alerts your phone the moment a new or abandoned order arrives, even when it's closed.",
  },
  {
    bn: "Messenger ও WhatsApp থেকে অটো লিড (শীঘ্রই)",
    en: "Auto leads from Messenger and WhatsApp (soon)",
    bnText: "ইনবক্সে কাস্টমার নাম, নম্বর, ঠিকানা লিখলেই নিজে থেকে লিড হয়ে আসবে, ঝুঁকিও চেক হবে। এখনই কাস্টমারের মেসেজ পেস্ট করলে নাম-নম্বর-ঠিকানা নিজে থেকে বের হয়।",
    enText: "When a buyer sends their name, number and address to your inbox, it becomes a lead with a risk check. Today you can paste a buyer's message and the name, number and address are filled in.",
  },
  {
    bn: "Facebook বিজ্ঞাপনে আসল ক্রেতা (CAPI)",
    en: "Real buyers for your Facebook ads (CAPI)",
    bnText: "শুধু ডেলিভারি হওয়া অর্ডার Facebook-এ Purchase হিসেবে যায়, তাই বিজ্ঞাপন ফেক অর্ডারের পেছনে টাকা খরচ করে না। কোন ক্যাম্পেইন থেকে কত বিক্রি আর ROAS-ও দেখায় (CAPI গ্রোথ ও প্রো প্যাকেজে)।",
    enText: "Only delivered orders go to Facebook as Purchase, so ads stop chasing fake orders. See sales and ROAS per campaign too (CAPI on Growth and Pro).",
  },
  {
    bn: "কাস্টমার নিজেই উত্তর দেন",
    en: "Buyers answer for themselves",
    bnText: "নতুন অর্ডারে কাস্টমার SMS লিংকে চেপে নিশ্চিত বা বাতিল করেন। ডেলিভারি না হলে ট্র্যাকিং পাতায় জানান আবার পাঠাবেন, অন্য দিন নেবেন নাকি নতুন ঠিকানা। সবাইকে কল করার ঝামেলা কমে।",
    enText: "Buyers confirm or cancel a new order from an SMS link. If delivery fails they say on the tracking page whether to resend, deliver another day or use a new address. Fewer calls to make.",
  },
  {
    bn: "পার্সেল SMS ও ট্র্যাকিং পাতা",
    en: "Parcel SMS and tracking page",
    bnText: "পার্সেল বুক হলেই কাস্টমার SMS আর ট্র্যাকিং লিংক পান, ডেলিভারিতে সমস্যা হলে আলাদা SMS যায়।",
    enText: "Buyers get an SMS and tracking link as soon as the parcel is booked, and another SMS if delivery runs into trouble.",
  },
  {
    bn: "স্টকের হিসাব",
    en: "Stock tracking",
    bnText: "পার্সেল বুক হলে স্টক কমে, ফেরত এলে বাড়ে, কম পড়লে সতর্ক করে। ওয়েবসাইট থাকলে স্টক সাইটের সাথে মিলে যায়।",
    enText: "Stock goes down when a parcel is booked and back up on returns, with a low-stock warning. With a website, stock stays in step with your site.",
  },
  {
    bn: "সব দোকানের মিলিত নেটওয়ার্ক স্কোর",
    en: "Network score across all shops",
    bnText: "কুরিয়ারের রেশিওর পাশে SalesRescue-এর সব দোকানে ঐ নম্বরের ডেলিভারি আর ফেরতের সংখ্যা। কোন দোকানের তথ্য দেখায় না। VPN দিয়ে আসা অর্ডারও যাচাই করা যায়।",
    enText: "Next to the courier ratio, how that number did across all SalesRescue shops, as counts only. Orders placed through a VPN can be checked too.",
  },
  {
    bn: "Chrome এক্সটেনশন",
    en: "Chrome extension",
    bnText: "Messenger বা Business Suite-এ কাস্টমারের নম্বরের পাশে এক ক্লিকে ঝুঁকি চেক আর লিড সেভ, প্যানেল খুলতে হয় না।",
    enText: "One click next to a buyer's number in Messenger or Business Suite checks the risk and saves the lead, without opening the panel.",
  },
  {
    bn: "একাধিক দোকান এক লগইনে",
    en: "Several shops, one login",
    bnText: "একাধিক পেজ বা দোকান থাকলে এক লগইনেই সব, এক চাপে দোকান বদলান (প্রো প্যাকেজে)।",
    enText: "Run several pages or shops from one login and switch with a tap (Pro plan).",
  },
  {
    bn: "Google Sheet-এ অর্ডার",
    en: "Orders in Google Sheets",
    bnText: "একটা লাইন শিটে পেস্ট করলেই অর্ডার নিজে থেকে আসে আর আপডেট হয়। Excel-এর জন্য CSV ডাউনলোডও আছে।",
    enText: "Paste one line into a sheet and your orders arrive and stay updated. CSV download for Excel too.",
  },
  {
    bn: "কল টিমের জন্য লিড লিস্ট",
    en: "A lead list built for calling",
    bnText: "কাকে আগে কল করবেন, কে ধরেনি, কাকে পরে কল দিতে হবে, সব এক জায়গায়, সময় হলে রিমাইন্ডার।",
    enText: "Who to call first, who didn't pick up, who to call back, with a reminder when it's time.",
  },
  {
    bn: "কাস্টমারের পুরো ইতিহাস",
    en: "Full customer history",
    bnText: "নম্বরে চাপলেই আগের সব চেকআউট, কলের নোট আর পাঠানো SMS।",
    enText: "Tap a number to see every past checkout, call note and SMS sent.",
  },
  {
    bn: "WhatsApp-এ এক চাপে মেসেজ",
    en: "One-tap WhatsApp messages",
    bnText: "নাম, পণ্য আর দাম বসানো তৈরি বাংলা মেসেজ, নিজের মতো বদলে নেওয়া যায়।",
    enText: "Ready Bangla messages with the name, product and price filled in, and you can edit them.",
  },
  {
    bn: "পুরনো কাস্টমার ফেরানো ও রিভিউ SMS",
    en: "Win-back and review SMS",
    bnText: "আগের ক্রেতাদের নতুন অফার পাঠান, ডেলিভারির পর রিভিউ চান।",
    enText: "Send past buyers a new offer and ask for a review after delivery.",
  },
  {
    bn: "লস রিপোর্ট",
    en: "Loss report",
    bnText: "কত টাকা অসম্পূর্ণ চেকআউটে, কত ফেক অর্ডারে আর কত ঝুঁকির COD-তে আটকে আছে।",
    enText: "How much is stuck in abandoned checkouts, fake orders and risky COD.",
  },
  {
    bn: "চেকআউট ডাউন অ্যালার্ট",
    en: "Checkout-down alert",
    bnText: "অ্যাড চলার সময় চেকআউট পেজ বন্ধ হলে সাথে সাথে Telegram-এ জানাবে।",
    enText: "A Telegram alert the moment your checkout page goes down while ads run.",
  },
];

function CardTitle({ index, title }: { index: string; title: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="font-numeric text-sm font-semibold text-emerald">{index}</span>
      <h3 className="text-lg font-semibold leading-7">{title}</h3>
    </div>
  );
}
