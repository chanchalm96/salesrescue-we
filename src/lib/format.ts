const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

/** English digits only. Bangla digits are mapped before any other cleanup. */
export function toEnglishDigits(input: string): string {
  return input.replace(/[০-৯]/g, (digit) => {
    const index = BANGLA_DIGITS.indexOf(digit);
    return index === -1 ? digit : String(index);
  });
}

/**
 * Normalize a Bangladeshi mobile number to 11 digits starting with 0.
 * Accepts Bangla or English digits, spaces, dashes, and an optional 88 prefix.
 */
export function normalizePhone(input: string): string {
  let digits = toEnglishDigits(input).replace(/\D/g, "");
  if (digits.startsWith("880")) digits = `0${digits.slice(3)}`;
  if (digits.length === 10 && digits.startsWith("1")) digits = `0${digits}`;
  return digits;
}

export function isBdMobile(digits: string): boolean {
  return /^01[3-9]\d{8}$/.test(digits);
}

/** 01711-000111 */
export function formatPhone(digits: string): string {
  if (digits.length !== 11) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

/** 8801XXXXXXXXX, or null when the input is not a BD mobile number. */
export function toWaDigits(input: string): string | null {
  const digits = normalizePhone(input);
  if (!isBdMobile(digits)) return null;
  return `880${digits.slice(1)}`;
}

export function formatTaka(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  return `${sign}৳${Math.abs(rounded).toLocaleString("en-US")}`;
}

export function formatCount(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}
