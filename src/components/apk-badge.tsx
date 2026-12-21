"use client";

import { ANDROID_APP } from "@/lib/app-release";
import { useT } from "@/lib/site-prefs";

/**
 * A store-style "Download Android APK" badge that downloads the app straight away.
 * Colors come from CSS (.sr-apk-badge in globals.css): black on the light site, white on the dark
 * one. The theme is set on <html> before the first paint, so the badge never flashes the wrong color.
 */
export function ApkBadge({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <a
      href={ANDROID_APP.file}
      download
      className={`sr-apk-badge sr-app-hide inline-flex items-center gap-3 rounded-xl border px-4 py-2 transition hover:opacity-90 ${className}`}
      aria-label={t("Android অ্যাপের APK ডাউনলোড করুন", "Download the Android app APK")}
    >
      <svg viewBox="0 0 48 48" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect x="11" y="3" width="26" height="42" rx="5" fill="#A4C639" />
        <rect className="sr-apk-screen" x="14" y="8" width="20" height="28" rx="2" />
        <circle className="sr-apk-screen" cx="24" cy="40.5" r="2" />
        <path className="sr-apk-arrow" d="M24 13v12m0 0-4.5-4.5M24 25l4.5-4.5M18.5 30h11" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="leading-tight">
        <span className="block text-[11px] font-medium opacity-75">{t("ডাউনলোড করুন", "Download")}</span>
        <span className="block text-lg font-semibold tracking-tight">Android APK</span>
      </span>
    </a>
  );
}
