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
