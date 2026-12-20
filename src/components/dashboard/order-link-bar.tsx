"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { panel } from "@/components/dashboard/theme";
import { Check, Copy, ExternalLink, Link2, Share2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

function noSubscribe() {
  return () => {};
}

/** The one-page order link, kept at hand on the Leads tab for shops that sell on a Facebook page. */
export function OrderLinkBar({ slug }: { slug: string }) {
  const { tr } = useI18n();
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
  const canShare = useSyncExternalStore(noSubscribe, () => typeof navigator.share === "function", () => false);
  const [copied, setCopied] = useState(false);
  const link = origin ? `${origin}/order/${slug}` : "";
  const btn =
    "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 text-sm font-semibold text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34D399]";

  return (
    <section className={`${panel} min-w-0 p-4`} aria-label={tr("পেজের অর্ডার লিংক", "Page order link")}>
      <div className="flex items-start gap-3">
        <span className="sr-on-fill flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0866FF] text-white">
          <Link2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">{tr("Facebook পেজের অর্ডার লিংক", "Facebook page order link")}</p>
          <p className="text-xs leading-5 text-[#94A3B8]">
            {tr("ইনবক্সে বা পোস্টে দিন। কাস্টমার নিজেই নাম-ঠিকানা দিয়ে অর্ডার করবে, এখানে লিড হয়ে আসবে।", "Share it in the inbox or a post. Buyers fill in their own details and the order lands here.")}
          </p>
          <p className="mt-1.5 break-all font-numeric text-sm text-[#34D399]">{link || "…"}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <button
          type="button"
          className={btn}
          disabled={!link}
          onClick={() => {
            void navigator.clipboard.writeText(link).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            });
          }}
        >
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copied ? tr("কপি হয়েছে", "Copied") : tr("কপি", "Copy")}
        </button>
        {canShare ? (
          <button type="button" className={btn} disabled={!link} onClick={() => void navigator.share({ url: link }).catch(() => {})}>
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {tr("শেয়ার", "Share")}
          </button>
        ) : (
          <a className={`${btn} ${link ? "" : "pointer-events-none opacity-50"}`} href={link ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}` : undefined} target="_blank" rel="noreferrer">
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {tr("শেয়ার", "Share")}
          </a>
        )}
        <a className={`${btn} ${link ? "" : "pointer-events-none opacity-50"}`} href={link || undefined} target="_blank" rel="noreferrer">
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          {tr("দেখুন", "Open")}
        </a>
      </div>
    </section>
  );
}
