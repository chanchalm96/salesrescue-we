"use client";

import { panel } from "@/components/dashboard/theme";
import { useI18n } from "@/components/dashboard/prefs";
import { supportContacts } from "@/lib/support";
import { Clock, LifeBuoy, Mail, MessageCircle, Phone, X } from "lucide-react";
import { useEffect, useRef } from "react";

export function SupportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { locale, t } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);
  const hours = locale === "en" ? supportContacts.hoursEn : supportContacts.hoursBn;

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dash-support-title"
        className={`${panel} grid w-full max-w-md gap-3 p-5`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">
              <LifeBuoy className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="dash-support-title" className="text-lg font-semibold text-white">
                {t.support.title}
              </h2>
              <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{t.support.body}</p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#94A3B8]"
            onClick={onClose}
            aria-label={t.support.close}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <a
          className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 transition hover:bg-white/10"
          href={supportContacts.whatsappHref}
          target="_blank"
          rel="noreferrer"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <MessageCircle className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
            {t.support.whatsapp}
          </span>
          <span className="mt-1 block text-xs text-[#94A3B8]">{t.support.whatsappHint}</span>
          <span className="mt-1 block font-numeric text-sm font-semibold tabular-nums text-white">{supportContacts.whatsappDisplay}</span>
        </a>
        <a className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 transition hover:bg-white/10" href={supportContacts.phoneHref}>
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <Phone className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
            {t.support.phone}
          </span>
          <span className="mt-1 block text-xs text-[#94A3B8]">{t.support.phoneHint}</span>
          <span className="mt-1 block font-numeric text-sm font-semibold tabular-nums text-white">{supportContacts.phoneDisplay}</span>
        </a>
        <a className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 transition hover:bg-white/10" href={supportContacts.emailHref}>
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <Mail className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
            {t.support.email}
          </span>
          <span className="mt-1 block font-numeric text-sm font-semibold text-white">{supportContacts.email}</span>
        </a>
        <p className="flex items-center gap-2 text-sm text-[#94A3B8]">
          <Clock className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
          <span>
            {t.support.hours}: <span className="font-semibold text-white">{hours}</span>
          </span>
        </p>
      </div>
    </div>
  );
}
