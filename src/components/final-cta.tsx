"use client";

import { useT } from "@/lib/site-prefs";
import { supportContacts } from "@/lib/support";
import { Clock, Mail, MessageCircle } from "lucide-react";

/** Closing call to action plus the one place support contacts are listed. */
export function FinalCta() {
  const t = useT();
  return (
    <section id="support" className="scroll-mt-24 bg-[#041510] px-4 py-12 text-ivory sm:px-6 sm:py-20">
      <div className="mx-auto w-full max-w-4xl text-center">
        <h2 className="text-[1.8rem] font-semibold leading-snug tracking-tight text-balance text-white sm:text-[2.6rem]">
          {t("আজই নিজের স্টোরে চালু করে দেখুন", "Try it on your own store today")}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-[17px] leading-8 text-ivory/75">
          {t(
            "২ মিনিটে অ্যাকাউন্ট খুলুন, স্নিপেট বসান, আর ১৪ দিন ফ্রিতে নিজের অর্ডারেই ফল দেখুন। কার্ড লাগবে না। সেটআপে আটকালে WhatsApp-এ আমরা আছি।",
            "Open an account in 2 minutes, add the snippet and see results on your own orders for 14 days free. No card needed. Stuck on setup? We're on WhatsApp.",
          )}
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <a href="/signup" className="glow-btn">{t("১৪ দিন ফ্রি শুরু করুন", "Start 14-day free trial")}</a>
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
