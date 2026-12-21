"use client";

import { ANDROID_APP } from "@/lib/app-release";
import { useSiteTheme, useT } from "@/lib/site-prefs";

/** A store-style "Download Android APK" badge that downloads the app straight away. */
export function ApkBadge({ className = "" }: { className?: string }) {
  const t = useT();
  // On the dark site a light badge stands out better; on the light site it stays black.
  const dark = useSiteTheme() === "dark";
  return (
    <a
      href={ANDROID_APP.file}
      download
      className={`sr-app-hide inline-flex items-center gap-3 rounded-xl border px-4 py-2 transition hover:opacity-90 ${className}`}
      style={dark ? { backgroundColor: "#FFFFFF", color: "#000000", borderColor: "#FFFFFF" } : { backgroundColor: "#000000", color: "#FFFFFF", borderColor: "#000000" }}
      aria-label={t("Android অ্যাপের APK ডাউনলোড করুন", "Download the Android app APK")}
    >
      <svg viewBox="0 0 48 48" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect x="11" y="3" width="26" height="42" rx="5" fill="#A4C639" />
        <rect x="14" y="8" width="20" height="28" rx="2" fill={dark ? "#fff" : "#000"} />
        <circle cx="24" cy="40.5" r="2" fill={dark ? "#fff" : "#000"} />
        <path d="M24 13v12m0 0-4.5-4.5M24 25l4.5-4.5M18.5 30h11" stroke={dark ? "#5E8C1F" : "#A4C639"} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="leading-tight">
        <span className="block text-[11px] font-medium" style={{ opacity: 0.75 }}>{t("ডাউনলোড করুন", "Download")}</span>
        <span className="block text-lg font-semibold tracking-tight">Android APK</span>
      </span>
    </a>
  );
}
