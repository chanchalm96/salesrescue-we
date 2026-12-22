import { api } from "@/lib/api";
import { bn } from "@/lib/format";
import { tr } from "@/lib/prefs";
import { colors } from "@/lib/theme";

export type Access = { state: string; daysLeft: number | null; graceDaysLeft: number | null; trial: boolean; planName: string | null };

export async function fetchAccess(): Promise<Access | null> {
  try {
    const d = await api<{ access: Access }>("/api/dashboard/billing");
    return d.access ?? null;
  } catch {
    return null;
  }
}

/** Short plan line, e.g. "ফ্রি ট্রায়াল · ৯ দিন বাকি". `urgent` means show it loudly. */
export function planLine(a: Access): { text: string; color: string; urgent: boolean } {
  const days = a.daysLeft ?? 0;
  if (a.state === "active") {
    if (a.trial) return { text: tr(`ফ্রি ট্রায়াল · ${bn(days)} দিন বাকি`, `Free trial · ${days} days left`), color: days <= 3 ? colors.amber : colors.brand, urgent: true };
    const name = a.planName ? `${a.planName} · ` : "";
    return { text: tr(`${name}${bn(days)} দিন বাকি`, `${name}${days} days left`), color: days <= 5 ? colors.amber : colors.green, urgent: days <= 5 };
  }
  if (a.state === "grace") return { text: tr(`মেয়াদ শেষ · আরো ${bn(a.graceDaysLeft ?? 0)} দিন চলবে`, `Expired · works ${a.graceDaysLeft ?? 0} more days`), color: colors.amber, urgent: true };
  if (a.state === "suspended") return { text: tr("সাময়িক বন্ধ · সাপোর্টে যোগাযোগ করুন", "Paused · contact support"), color: colors.red, urgent: true };
  return { text: tr("মেয়াদ শেষ · পেমেন্ট করলে আবার চালু", "Expired · pay to turn back on"), color: colors.red, urgent: true };
}
