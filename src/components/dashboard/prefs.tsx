"use client";

import { copy, localizeCourierLabel, translateMessage } from "@/components/dashboard/copy";
import { APP_THEME_KEY, inApp, LOCALE_KEY, THEME_KEY } from "@/components/dashboard/pref-keys";
import {
  formatCountLocale,
  formatIndexLocale,
  formatPercentLocale,
  formatShortDate,
  formatTakaLocale,
  toBanglaDigits,
  type DashboardLocale,
} from "@/lib/locale-format";
import { useSyncExternalStore } from "react";

export type DashboardTheme = "dark" | "light";

const PREF_EVENT = "sr-dashboard-prefs";

function subscribe(onChange: () => void) {
  window.addEventListener(PREF_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(PREF_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readTheme(): DashboardTheme {
  try {
    // In the app light is the default; in the browser the dashboard defaults to dark.
    if (inApp()) return localStorage.getItem(APP_THEME_KEY) === "dark" ? "dark" : "light";
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return inApp() ? "light" : "dark";
  }
}

function readLocale(): DashboardLocale {
  try {
    return localStorage.getItem(LOCALE_KEY) === "en" ? "en" : "bn";
  } catch {
    return "bn";
  }
}

function publish() {
  window.dispatchEvent(new Event(PREF_EVENT));
}

export function applyDashboardPreferences() {
  const root = document.documentElement;
  root.setAttribute("data-sr-theme", readTheme());
  root.setAttribute("data-sr-locale", readLocale());
}

export function setDashboardTheme(theme: DashboardTheme) {
  try {
    localStorage.setItem(inApp() ? APP_THEME_KEY : THEME_KEY, theme);
  } catch {
    /* private mode or blocked storage */
  }
  document.documentElement.setAttribute("data-sr-theme", theme);
  publish();
}

export function setDashboardLocale(locale: DashboardLocale) {
  try {
    localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    /* private mode or blocked storage */
  }
  document.documentElement.setAttribute("data-sr-locale", locale);
  publish();
}

export function useDashboardTheme(): DashboardTheme {
  return useSyncExternalStore(subscribe, readTheme, () => "dark");
}

export function useDashboardLocale(): DashboardLocale {
  return useSyncExternalStore(subscribe, readLocale, () => "bn");
}

export function useI18n() {
  const locale = useDashboardLocale();
  const t = copy[locale];
  return {
    locale,
    t,
    /** Inline copy for newer screens: Bangla first, English second. */
    tr: (bn: string, en: string) => (locale === "en" ? en : bn),
    count: (value: number) => formatCountLocale(value, locale),
    taka: (value: number) => formatTakaLocale(value, locale),
    percent: (value: number) => formatPercentLocale(value, locale),
    index: (value: number) => formatIndexLocale(value, locale),
    digits: (value: string) => (locale === "bn" ? toBanglaDigits(value) : value),
    date: (iso: string) => formatShortDate(iso, locale),
    message: (text: string) => translateMessage(text, locale),
    courier: (label: string) => localizeCourierLabel(label, locale),
  };
}
