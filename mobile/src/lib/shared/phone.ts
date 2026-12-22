// Copied from the website: src/lib/phone.ts. Keep the two copies the same.
const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Map Bangla digits to ASCII and drop spaces, dashes, parentheses, and a leading plus. */
export function digitsOnly(raw: string): string {
  let digits = "";
  for (const char of raw) {
    const banglaIndex = BANGLA_DIGITS.indexOf(char);
    if (banglaIndex >= 0) {
      digits += String(banglaIndex);
      continue;
    }
    if (char >= "0" && char <= "9") digits += char;
  }
  return digits;
}

export type NormalizedPhone =
  | { ok: true; phone: string }
  | { ok: false; phone: null };

/**
 * Normalize a Bangladeshi mobile number to 11 digits (`01XXXXXXXXX`).
 * Accepts Bangla or English digits, `+8801…`, `8801…`, and a 10-digit `1…` form.
 * Operator prefixes are limited to 013–019.
 */
export function normalizeBdPhone(raw: string): NormalizedPhone {
  if (typeof raw !== "string") return { ok: false, phone: null };
  let digits = digitsOnly(raw);
  if (digits.startsWith("880")) digits = `0${digits.slice(3)}`;
  else if (digits.length === 10 && digits.startsWith("1")) digits = `0${digits}`;
  if (!/^01[3-9]\d{8}$/.test(digits)) return { ok: false, phone: null };
  return { ok: true, phone: digits };
}

/** `8801XXXXXXXXX` for wa.me links. */
export function toWaNumber(phone: string): string | null {
  const normalized = normalizeBdPhone(phone);
  if (!normalized.ok) return null;
  return `880${normalized.phone.slice(1)}`;
}
