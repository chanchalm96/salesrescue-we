const VISIBLE_PREFIX = 6;
const MASK = "•".repeat(12);

/** `sr_8Yn_••••••••••••` — enough to recognize the key, never the rest of it. */
export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (trimmed.length <= VISIBLE_PREFIX + 4) return MASK;
  return `${trimmed.slice(0, VISIBLE_PREFIX)}_${MASK}`;
}

/** Replace a secret inside a snippet or webhook preview. Copy actions keep the original. */
export function maskSecret(text: string, secret: string): string {
  if (!secret || secret.length < 8 || !text.includes(secret)) return text;
  return text.split(secret).join(maskApiKey(secret));
}
