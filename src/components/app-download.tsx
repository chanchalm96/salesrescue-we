"use client";

import { ANDROID_APP } from "@/lib/app-release";
import { shareApp, whatsappShareHref } from "@/lib/share-app";
import { useSiteLocale, useT } from "@/lib/site-prefs";
import { primaryBtn, secondaryBtn } from "@/lib/ui";
import { BellRing, Download, MousePointerClick, PhoneCall, Share2, ShieldCheck, Smartphone } from "lucide-react";
import { useState } from "react";
import Image from "next/image";

const FEATURES = [
  { icon: BellRing, bn: "অ্যাপ বন্ধ থাকলেও নতুন অর্ডারের নোটিফিকেশন", en: "New-order alerts even when the app is closed" },
  { icon: PhoneCall, bn: "এক চাপে কাস্টমারকে কল বা WhatsApp", en: "Call or WhatsApp a customer in one tap" },
  { icon: Smartphone, bn: "হোম স্ক্রিন থেকে খুলুন, পুরো স্ক্রিনে চলে", en: "Opens from your home screen, full screen" },
  { icon: MousePointerClick, bn: "ওয়েবসাইটের সব ফিচার, সবসময় আপডেটেড", en: "Every website feature, always up to date" },
];

const STEPS = [
  { bn: "নিচের বাটন চেপে APK ফাইল নামান।", en: "Tap the button below to download the APK." },
  { bn: "ডাউনলোড শেষ হলে নোটিফিকেশন বা Files অ্যাপ থেকে ফাইলটা খুলুন।", en: "When it finishes, open the file from the notification or the Files app." },
  {
    bn: "ফোন \"অজানা অ্যাপ\" নিয়ে জিজ্ঞেস করলে Settings চেপে Chrome-এর জন্য \"Allow from this source\" চালু করুন, তারপর ফিরে আসুন।",
    en: "If the phone asks about unknown apps, tap Settings, turn on \"Allow from this source\" for Chrome, then go back.",
  },
  { bn: "Install চাপুন। তারপর অ্যাপ খুলে লগইন করুন।", en: "Tap Install, then open the app and log in." },
  { bn: "ওপরের 🔔 বেল → \"ফোন ও কম্পিউটারে নোটিফিকেশন\" → চালু করুন।", en: "Tap the 🔔 bell → \"Phone & computer notifications\" → Turn on." },
];

export function AppDownload() {
  const t = useT();
  const size = ANDROID_APP.sizeMb > 0 ? ` · ${ANDROID_APP.sizeMb.toFixed(1)} MB` : "";

  return (
    <main id="main" className="bg-ivory px-4 pb-20 pt-28 sm:px-6">
      <div className="mx-auto grid w-full max-w-5xl gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
        <div>
          <div className="flex items-center gap-4">
            <Image src="/icons/icon-192.png" alt="" width={72} height={72} className="h-[72px] w-[72px] rounded-[20px] shadow-[0_12px_30px_rgba(4,21,16,0.18)]" priority />
            <div>
              <p className="text-sm font-semibold text-safe">{t("Android অ্যাপ", "Android app")}</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">SalesRescue</h1>
            </div>
          </div>
          <p className="mt-5 max-w-xl text-lg leading-8 text-muted">
            {t(
              "দোকানের সব লিড, অর্ডার আর রিস্ক চেক এখন ফোনের অ্যাপে। নতুন অর্ডার এলে সাথে সাথে জানবেন।",
              "All your leads, orders and risk checks in a phone app. Know the moment a new order comes in.",
            )}
          </p>

          <ul className="mt-7 grid gap-3 sm:grid-cols-2">
            {FEATURES.map((item) => (
              <li key={item.en} className="flex items-start gap-3 rounded-2xl border border-line bg-white px-4 py-3">
                <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-safe" aria-hidden="true" />
                <span className="text-[15px] leading-6 text-ink">{t(item.bn, item.en)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
            <a href={ANDROID_APP.file} download className={`${primaryBtn} gap-2 whitespace-nowrap`}>
              <Download className="h-5 w-5" aria-hidden="true" />
              {t("APK ডাউনলোড করুন", "Download the APK")}
            </a>
            <ShareLink />
            <a href="/login" className={`${secondaryBtn} whitespace-nowrap`}>
              {t("ওয়েবসাইটে লগইন", "Log in on the website")}
            </a>
          </div>
          <p className="mt-3 text-sm text-muted">
            {t(`ভার্সন ${ANDROID_APP.version}${size} · Android ${ANDROID_APP.minAndroid} বা নতুন`, `Version ${ANDROID_APP.version}${size} · Android ${ANDROID_APP.minAndroid} or newer`)}
          </p>
        </div>

        <div className="rounded-[1.5rem] border border-line bg-white p-6 shadow-[0_24px_60px_rgba(4,21,16,0.08)]">
          <h2 className="text-lg font-semibold text-ink">{t("কীভাবে ইনস্টল করবেন", "How to install")}</h2>
          <ol className="mt-5 grid gap-4">
            {STEPS.map((step, index) => (
              <li key={step.en} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink font-numeric text-sm font-semibold text-ivory">{index + 1}</span>
                <p className="pt-1 text-[15px] leading-7 text-ink">{t(step.bn, step.en)}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex items-start gap-2 rounded-2xl border border-line bg-ivory px-4 py-3 text-sm leading-6 text-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" aria-hidden="true" />
            <p>
              {t(
                "অ্যাপটা এখনো Play Store-এ আসেনি, তাই Chrome বা Play Protect \"ক্ষতিকর হতে পারে\" বা \"অজানা ডেভেলপার\" বলতে পারে। শুধু salesrescue.com থেকে নামানো ফাইলই ইনস্টল করুন। Play Store-এ এলে সেখান থেকেও পাবেন।",
                "The app is not on the Play Store yet, so Chrome or Play Protect may say the file \"might be harmful\" or is from an \"unknown developer\". Only install the file from salesrescue.com. Once it is on the Play Store you can get it there too.",
              )}
            </p>
          </div>
          <p className="mt-4 text-sm leading-6 text-muted">
            {t("iPhone? Safari-তে salesrescue.com/dashboard খুলে Share → \"Add to Home Screen\" চাপুন।", "iPhone? Open salesrescue.com/dashboard in Safari, then Share → \"Add to Home Screen\".")}
          </p>
          <details className="mt-4 text-xs text-muted">
            <summary className="cursor-pointer font-semibold">{t("ফাইল যাচাইয়ের তথ্য", "File verification details")}</summary>
            <p className="mt-2 break-all font-mono">Package: com.salesrescue.app</p>
            <p className="mt-1 break-all font-mono">SHA-256: {ANDROID_APP.sha256}</p>
          </details>
        </div>
      </div>
    </main>
  );
}

/** Lets a shop owner pass the app to their staff or friends. */
function ShareLink() {
  const t = useT();
  const bn = useSiteLocale() !== "en";
  const [copied, setCopied] = useState<"" | "copied" | "failed">("");
  return (
    <span className="flex flex-col gap-1">
      <button
        type="button"
        className={`${secondaryBtn} gap-2 whitespace-nowrap`}
        onClick={async () => {
          const result = await shareApp(bn);
          if (result === "copied" || result === "failed") setCopied(result);
        }}
      >
        <Share2 className="h-5 w-5" aria-hidden="true" />
        {t("অ্যাপ শেয়ার করুন", "Share the app")}
      </button>
      {copied ? (
        <span className="text-xs text-muted" role="status">
          {copied === "copied" ? t("লিংক কপি হয়েছে। ", "Link copied. ") : t("কপি করা যায়নি। ", "Couldn't copy. ")}
          <a href={whatsappShareHref(bn)} target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald underline">
            {t("WhatsApp-এ পাঠান", "Send on WhatsApp")}
          </a>
        </span>
      ) : null}
    </span>
  );
}
