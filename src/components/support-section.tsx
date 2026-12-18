import { supportContacts } from "@/lib/support";
import { Clock, Mail, MessageCircle, Phone } from "lucide-react";

export function SupportSection() {
  return (
    <section id="support" className="scroll-mt-24 border-t border-white/10 bg-[#06201a] px-4 py-16 text-ivory sm:px-6 sm:py-24">
      <div className="mx-auto w-full max-w-5xl">
        <div className="mx-auto max-w-2xl text-center">
          <p className="inline-flex rounded-full border border-[#34D399]/40 bg-[#10B981]/10 px-3 py-1 text-xs font-semibold tracking-wide text-[#34D399]">
            সাপোর্ট
          </p>
          <h2 className="mt-4 text-[1.7rem] font-semibold leading-snug tracking-tight text-balance text-white sm:text-4xl">যোগাযোগ করুন</h2>
          <p className="mx-auto mt-3 max-w-xl text-base leading-8 text-ivory/75">
            স্নিপেট, অর্ডার পেজ বা COD সেটআপ নিয়ে আটকে গেলে সরাসরি যোগাযোগ করুন।
          </p>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <a
            href={supportContacts.whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="group flex min-h-72 flex-col rounded-[1.6rem] bg-gradient-to-br from-[#115e59] to-[#0f766e] p-6 text-white shadow-[0_20px_50px_rgba(15,118,110,0.28)] transition hover:-translate-y-0.5 sm:p-7"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <MessageCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="mt-6 text-2xl font-semibold">WhatsApp</span>
            <span className="mt-1 text-sm text-white/80">সবচেয়ে দ্রুত রেসপন্স</span>
            <span className="mt-6 font-numeric text-3xl font-semibold tracking-tight">{supportContacts.whatsappDisplay}</span>
            <span className="mt-auto pt-8 text-sm font-semibold">মেসেজ করুন →</span>
          </a>
          <a
            href={supportContacts.phoneHref}
            className="group flex min-h-72 flex-col rounded-[1.6rem] bg-gradient-to-br from-[#10211c] to-[#1a3c33] p-6 text-white ring-1 ring-[#34D399]/35 transition hover:-translate-y-0.5 sm:p-7"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#10B981]/20 text-[#34D399]">
              <Phone className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="mt-6 text-2xl font-semibold">ফোন</span>
            <span className="mt-1 text-sm text-white/80">সরাসরি কথা বলুন</span>
            <span className="mt-6 font-numeric text-3xl font-semibold tracking-tight">{supportContacts.phoneDisplay}</span>
            <span className="mt-auto pt-8 text-sm font-semibold text-[#34D399]">কল করুন →</span>
          </a>
        </div>

        <div className="mt-4 flex flex-col gap-4 rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#10B981]/15 text-[#34D399]">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-xs text-ivory/60">সাপোর্ট সময়</span>
              <span className="block text-sm font-semibold text-white">{supportContacts.hoursBn}</span>
            </span>
          </div>
          <a href={supportContacts.emailHref} className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#10B981]/15 text-[#34D399]">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs text-ivory/60">ইমেইল</span>
              <span className="block truncate font-numeric text-sm font-semibold text-white">{supportContacts.email}</span>
            </span>
          </a>
          <a href="/signup" className="glow-btn shrink-0">
            শুরু করুন →
          </a>
        </div>
      </div>
    </section>
  );
}
