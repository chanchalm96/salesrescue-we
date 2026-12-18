export const WEEKDAYS = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহ", "শুক্র", "শনি"] as const;
export const HOUR_BUCKETS = ["00-04", "04-08", "08-12", "12-16", "16-20", "20-24"] as const;

export type DailyActivityPoint = {
  label: string;
  date: string;
  count: number;
  isToday: boolean;
};

export function dhakaTodayKey(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function shiftDateKey(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const next = new Date(Date.UTC(year || 1970, (month || 1) - 1, day || 1));
  next.setUTCDate(next.getUTCDate() + days);
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, "0");
  const d = String(next.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function weekdayIndex(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year || 1970, (month || 1) - 1, day || 1)).getUTCDay();
}

export function activityDayKey(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value ?? ""));
  return match?.[1] ?? "";
}

/** Seven Dhaka calendar days ending today. Missing days stay at 0. */
export function buildDailyActivity(today: string, counts: ReadonlyMap<string, number>): DailyActivityPoint[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = shiftDateKey(today, index - 6);
    const count = counts.get(date) ?? 0;
    return {
      label: WEEKDAYS[weekdayIndex(date)] ?? "",
      date,
      count: Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0,
      isToday: date === today,
    };
  });
}

export function emptyPeakGrid(): number[][] {
  return Array.from({ length: WEEKDAYS.length }, () => Array.from({ length: HOUR_BUCKETS.length }, () => 0));
}
