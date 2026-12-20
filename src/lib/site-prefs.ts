"use client";

import { setDashboardLocale, useDashboardLocale } from "@/components/dashboard/prefs";
import { APP_THEME_KEY, inApp } from "@/components/dashboard/pref-keys";
import { SITE_THEME_KEY } from "@/lib/site-pref-keys";
import type { DashboardLocale } from "@/lib/locale-format";
import { useCallback, useSyncExternalStore } from "react";

/**
 * Public pages (home, fraud check) keep their own light/dark choice; the
 * dashboard defaults to dark and keeps its own. Language is shared with the
 * dashboard so a visitor who picks English stays in English after login.
 */
export type SiteTheme = "light" | "dark";
export type SiteLocale = DashboardLocale;

const THEME_EVENT = "sr-site-theme";

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readTheme(): SiteTheme {
  try {
    return localStorage.getItem(inApp() ? APP_THEME_KEY : SITE_THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applySiteTheme() {
  document.documentElement.setAttribute("data-site-theme", readTheme());
}

export function setSiteTheme(theme: SiteTheme) {
  try {
    localStorage.setItem(inApp() ? APP_THEME_KEY : SITE_THEME_KEY, theme);
  } catch {
    /* private mode or blocked storage */
  }
  document.documentElement.setAttribute("data-site-theme", theme);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function useSiteTheme(): SiteTheme {
  return useSyncExternalStore(subscribe, readTheme, () => "light");
}

export function setSiteLocale(locale: SiteLocale) {
  setDashboardLocale(locale);
  document.documentElement.lang = locale;
}

export function useSiteLocale(): SiteLocale {
  return useDashboardLocale();
}

/** `t("বাংলা", "English")` picks the copy for the visitor's language. */
export function useT() {
  const locale = useSiteLocale();
  return useCallback((bn: string, en: string) => (locale === "en" ? en : bn), [locale]);
}
