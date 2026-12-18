"use client";

import { OpenDemoButton } from "@/components/demo-request";
import { useT } from "@/lib/site-prefs";
import { supportContacts } from "@/lib/support";
import { Clock, Mail, MessageCircle } from "lucide-react";

/** Closing call to action plus the one place support contacts are listed. */
export function FinalCta() {
  const t = useT();
  return (
    <section id="support" className="scroll-mt-24 bg-[#041510] px-4 py-16 text-ivory sm:px-6 sm:py-24">
      <div className="mx-auto w-full max-w-4xl text-center">
        <h2 className="text-[1.8rem] font-semibold leading-snug tracking-tight text-balance text-white sm:text-[2.6rem]">
          {t("আপনার স্টোরে SalesRescue কেমন কাজ করবে, দেখে নিন", "See how SalesRescue works on your store")}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-[17px] leading-8 text-ivory/75">
          {t(
            "নাম, স্টোরের লিংক আর WhatsApp নম্বর দিন। আমরা যোগাযোগ করে আপনার অর্ডার দিয়েই দেখিয়ে দেব।",
            "Share your name, store link and WhatsApp number. We'll reach out and walk you through it with your own orders.",
          )}
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <OpenDemoButton className="glow-btn">{t("ফ্রি ডেমো বুক করুন", "Book a free demo")}</OpenDemoButton>
          <a href={supportContacts.whatsappHref} target="_blank" rel="noopener noreferrer" className="glass-btn">
            {t("WhatsApp-এ সরাসরি কথা বলুন", "Chat on WhatsApp")}
          </a>
        </div>

        <ul className="mx-auto mt-12 grid max-w-4xl gap-3 text-left sm:grid-cols-[1fr_1.35fr_1fr]">
          <li>
            <a href={supportContacts.phoneHref} className="flex h-full items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 hover:border-white/25">
              <MessageCircle className="h-5 w-5 shrink-0 text-[#34D399]" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-[13px] text-ivory/60">{t("WhatsApp ও ফোন", "WhatsApp & phone")}</span>
                <span className="block font-numeric text-[15px] font-semibold text-white">{supportContacts.phoneDisplay}</span>
              </span>
            </a>
          </li>
          <li>
            <a href={supportContacts.emailHref} className="flex h-full items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 hover:border-white/25">
              <Mail className="h-5 w-5 shrink-0 text-[#34D399]" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-[13px] text-ivory/60">{t("ইমেইল", "Email")}</span>
                <span className="block truncate font-numeric text-[15px] font-semibold text-white">{supportContacts.email}</span>
              </span>
            </a>
          </li>
          <li className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5">
            <Clock className="h-5 w-5 shrink-0 text-[#34D399]" aria-hidden="true" />
            <span>
              <span className="block text-[13px] text-ivory/60">{t("সাপোর্ট সময়", "Support hours")}</span>
              <span className="block text-[15px] font-semibold text-white">{t(supportContacts.hoursBn, supportContacts.hoursEn)}</span>
            </span>
          </li>
        </ul>
      </div>
    </section>
  );
}
