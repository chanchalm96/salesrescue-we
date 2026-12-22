const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export function bn(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export function taka(value: number): string {
  return "৳" + bn(Math.round(value).toLocaleString("en-IN"));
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
  if (minutes < 1) return "এইমাত্র";
  if (minutes < 60) return `${bn(minutes)} মিনিট আগে`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${bn(hours)} ঘণ্টা আগে`;
  return `${bn(Math.round(hours / 24))} দিন আগে`;
}

export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "শুভ রাত্রি";
  if (hour < 12) return "শুভ সকাল";
  if (hour < 16) return "শুভ দুপুর";
  if (hour < 19) return "শুভ বিকেল";
  return "শুভ সন্ধ্যা";
}
