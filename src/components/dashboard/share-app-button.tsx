"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { shareApp, whatsappShareHref } from "@/lib/share-app";
import { Share2 } from "lucide-react";
import { useEffect, useState } from "react";

/** "Share the app" for the dashboard: share sheet on phones, copy + WhatsApp on computers. */
export function ShareAppButton({ className, onDone }: { className: string; onDone?: () => void }) {
  const { tr, locale } = useI18n();
  const [note, setNote] = useState<"" | "copied" | "failed">("");
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(""), 6000);
    return () => clearTimeout(timer);
  }, [note]);
  return (
    <div>
      <button
        type="button"
        className={className}
        onClick={async () => {
          const result = await shareApp(locale !== "en");
          if (result === "copied" || result === "failed") setNote(result);
          if (result === "shared") onDone?.();
        }}
      >
        <Share2 className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
        {tr("অ্যাপ শেয়ার করুন", "Share the app")}
      </button>
      {note ? (
        <p className="px-3 pb-1 text-xs leading-5 text-[#94A3B8]" role="status">
          {note === "copied" ? tr("লিংক কপি হয়েছে। ", "Link copied. ") : tr("কপি করা যায়নি। ", "Couldn't copy. ")}
          <a href={whatsappShareHref(locale !== "en")} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#34D399] underline">
            {tr("WhatsApp-এ পাঠান", "Send on WhatsApp")}
          </a>
        </p>
      ) : null}
    </div>
  );
}
