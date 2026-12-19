"use client";

import { translateMessage } from "@/components/dashboard/copy";
import { useDashboardLocale } from "@/components/dashboard/prefs";
import { formatFullDate, formatTakaLocale, toBanglaDigits } from "@/lib/locale-format";

/**
 * Super Admin shares the shop dashboard's theme and language choice (same storage keys).
 * The panel is written in Bangla; each string carries its English next to it.
 */
export function useAdminT() {
  const locale = useDashboardLocale();
  const bn = locale === "bn";
  return {
    bn,
    locale,
    t: (bnText: string, enText: string) => (bn ? bnText : enText),
    msg: (message: string) => translateMessage(message, locale),
    taka: (value: number) => formatTakaLocale(value, locale),
    num: (value: number) => (bn ? toBanglaDigits(String(value)) : String(value)),
    date: (iso: string | null) => (iso ? formatFullDate(iso, locale) : "—"),
  };
}
