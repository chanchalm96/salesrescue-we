import { currentLocale } from "./prefs";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export function bn(value: number | string): string {
  if (currentLocale() === "en") return String(value);
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export function taka(value: number): string {
  const n = Math.round(value);
  return (n < 0 ? "−৳" : "৳") + bn(Math.abs(n).toLocaleString("en-IN"));
}

export function prettyPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "").replace(/^88/, "");
  return digits.length === 11 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : phone;
}

export function dialNumber(phone: string | null | undefined): string {
  return (phone ?? "").replace(/[^\d+]/g, "");
}

export function timeAgo(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  const en = currentLocale() === "en";
  if (minutes < 1) return en ? "just now" : "এইমাত্র";
  if (minutes < 60) return en ? `${minutes} min ago` : `${bn(minutes)} মিনিট আগে`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return en ? `${hours} h ago` : `${bn(hours)} ঘণ্টা আগে`;
  const days = Math.round(hours / 24);
  return en ? `${days} d ago` : `${bn(days)} দিন আগে`;
}

export function greeting(): string {
  const hour = new Date().getHours();
  const en = currentLocale() === "en";
  if (hour < 5) return en ? "Good night" : "শুভ রাত্রি";
  if (hour < 12) return en ? "Good morning" : "শুভ সকাল";
  if (hour < 16) return en ? "Good afternoon" : "শুভ দুপুর";
  if (hour < 19) return en ? "Good afternoon" : "শুভ বিকেল";
  return en ? "Good evening" : "শুভ সন্ধ্যা";
}
