"use client";

import { setSiteLocale, setSiteTheme, useSiteLocale, useSiteTheme, useT } from "@/lib/site-prefs";
import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";

/** Compact theme + language buttons for pages without the main navbar. */
export function PagePrefs({ onDark = false }: { onDark?: boolean }) {
  const t = useT();
  const theme = useSiteTheme();
  const locale = useSiteLocale();
  const nextTheme = theme === "dark" ? "light" : "dark";
  const dark = onDark || theme === "dark";

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        className={`sr-icon-btn ${dark ? "is-dark" : ""}`}
        onClick={() => setSiteTheme(nextTheme)}
        aria-label={nextTheme === "dark" ? t("ডার্ক মোড চালু করুন", "Switch to dark mode") : t("লাইট মোড চালু করুন", "Switch to light mode")}
      >
        {theme === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
      </button>
      <button
        type="button"
        className={`sr-icon-btn text-[13px] font-bold ${dark ? "is-dark" : ""}`}
        onClick={() => setSiteLocale(locale === "en" ? "bn" : "en")}
        aria-label={locale === "en" ? "বাংলায় দেখুন" : "View in English"}
        lang={locale === "en" ? "bn" : "en"}
      >
        {locale === "en" ? "বাং" : <span className="font-numeric">EN</span>}
      </button>
    </div>
  );
}

/** Keeps the browser tab title in the visitor's language. */
export function DocTitle({ bn, en }: { bn: string; en: string }) {
  const locale = useSiteLocale();
  useEffect(() => {
    document.title = locale === "en" ? en : bn;
  }, [locale, bn, en]);
  return null;
}
