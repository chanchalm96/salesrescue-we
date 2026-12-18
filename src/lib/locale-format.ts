const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

export type DashboardLocale = "bn" | "en";

export function toBanglaDigits(input: string): string {
  return input.replace(/\d/g, (digit) => BANGLA_DIGITS[Number(digit)] ?? digit);
}

export function formatCountLocale(value: number, locale: DashboardLocale): string {
  const text = Math.round(value).toLocaleString("en-US");
  return locale === "bn" ? toBanglaDigits(text) : text;
}

/** Keeps the ৳ sign. Localizes only the grouped digits. */
export function formatTakaLocale(value: number, locale: DashboardLocale): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  const body = Math.abs(rounded).toLocaleString("en-US");
  const digits = locale === "bn" ? toBanglaDigits(body) : body;
  return `${sign}৳${digits}`;
}

export function formatPercentLocale(value: number, locale: DashboardLocale): string {
  const text = `${Math.round(value)}%`;
  return locale === "bn" ? toBanglaDigits(text) : text;
}

export function formatIndexLocale(value: number, locale: DashboardLocale): string {
  const text = String(Math.round(value)).padStart(2, "0");
  return locale === "bn" ? toBanglaDigits(text) : text;
}

/** Calendar date keys are YYYY-MM-DD in Dhaka. Format without shifting the day. */
export function formatShortDate(iso: string, locale: DashboardLocale): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

/** A full timestamp as a Dhaka calendar date with the year, e.g. "18 Feb 2027". */
export function formatFullDate(iso: string, locale: DashboardLocale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

export function formatLeadWhen(iso: string, locale: DashboardLocale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  }).format(date);
}
