"use client";

import { setDashboardLocale, setDashboardTheme, useDashboardLocale, useDashboardTheme, useI18n } from "@/components/dashboard/prefs";
import { Moon, Sun } from "lucide-react";

export function DashboardPreferences({ stacked = false }: { stacked?: boolean }) {
  const { t } = useI18n();
  const theme = useDashboardTheme();
  const locale = useDashboardLocale();

  return (
    <div className={stacked ? "grid gap-1.5" : "flex flex-wrap items-center gap-1.5"}>
      <div role="group" aria-label={t.themeGroup} className={`sr-seg ${stacked ? "w-full" : ""}`}>
        <button type="button" className="sr-seg-btn sr-theme-dark" aria-pressed={theme === "dark"} onClick={() => setDashboardTheme("dark")}>
          <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t.dark}
        </button>
        <button type="button" className="sr-seg-btn sr-theme-light" aria-pressed={theme === "light"} onClick={() => setDashboardTheme("light")}>
          <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t.light}
        </button>
      </div>
      <div role="group" aria-label={t.languageGroup} className={`sr-seg ${stacked ? "w-full" : ""}`}>
        <button type="button" className="sr-seg-btn sr-lang-bn" aria-pressed={locale === "bn"} onClick={() => setDashboardLocale("bn")}>
          বাংলা
        </button>
        <button type="button" className="sr-seg-btn sr-lang-en" aria-pressed={locale === "en"} onClick={() => setDashboardLocale("en")}>
          EN
        </button>
      </div>
    </div>
  );
}

/** Phones: one icon button flips the theme, one flips the language. */
export function CompactPreferences() {
  const { t } = useI18n();
  const theme = useDashboardTheme();
  const locale = useDashboardLocale();
  const btn = "inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/80";
  return (
    <>
      <button
        type="button"
        className={btn}
        aria-label={`${t.themeGroup}: ${theme === "dark" ? t.light : t.dark}`}
        onClick={() => setDashboardTheme(theme === "dark" ? "light" : "dark")}
      >
        {theme === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
      </button>
      <button
        type="button"
        className={`${btn} text-[13px] font-bold`}
        aria-label={`${t.languageGroup}: ${locale === "en" ? "বাংলা" : "English"}`}
        lang={locale === "en" ? "bn" : "en"}
        onClick={() => setDashboardLocale(locale === "en" ? "bn" : "en")}
      >
        {locale === "en" ? "বাং" : <span className="font-numeric">EN</span>}
      </button>
    </>
  );
}
