"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { api } from "@/lib/api-client";
import { Megaphone, X } from "lucide-react";
import { useEffect, useState } from "react";

type Announcement = { tone: "info" | "warning"; textBn: string; textEn: string; version: string };

const DISMISS_KEY = "sr-announcement-closed:v1";

/** A notice the Super Admin posts for every shop. Closing it hides that notice for good on this browser. */
export function AnnouncementBar() {
  const { locale, tr } = useI18n();
  const [notice, setNotice] = useState<Announcement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api<{ announcement: Announcement | null }>("/api/dashboard/announcement", { signal: controller.signal })
      .then((data) => {
        const next = data.announcement;
        if (!next) return;
        let closed = "";
        try {
          closed = localStorage.getItem(DISMISS_KEY) ?? "";
        } catch {
          /* storage blocked */
        }
        if (closed !== next.version) setNotice(next);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  if (!notice) return null;
  const text = locale === "en" && notice.textEn.trim() ? notice.textEn : notice.textBn;
  const tone =
    notice.tone === "warning"
      ? "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FCD34D]"
      : "border-[#10B981]/40 bg-[#10B981]/10 text-[#6EE7B7]";

  return (
    <div role="status" className={`mb-4 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm leading-6 ${tone}`}>
      <Megaphone className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 whitespace-pre-line">{text}</p>
      <button
        type="button"
        className="-mr-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-white/10"
        aria-label={tr("ঘোষণা বন্ধ করুন", "Close notice")}
        onClick={() => {
          try {
            localStorage.setItem(DISMISS_KEY, notice.version);
          } catch {
            /* storage blocked */
          }
          setNotice(null);
        }}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
