/** Per-shop list of websites allowed to send leads with the shop's API key. Empty = any site. */

export const ALLOWED_DOMAINS_MAX = 10;

/** Turns "https://www.shop.com/checkout, shop.xyz" into ["shop.com", "shop.xyz"]. Invalid entries are dropped. */
export function parseAllowedDomains(text: string | null | undefined): string[] {
  if (!text) return [];
  const out: string[] = [];
  for (const piece of text.split(/[\s,;]+/)) {
    const raw = piece.trim().toLowerCase();
    if (!raw) continue;
    let host = raw;
    try {
      host = new URL(raw.includes("://") ? raw : `https://${raw}`).hostname;
    } catch {
      continue;
    }
    host = host.replace(/^www\./, "").replace(/\.$/, "");
    if (!/^(?=.{3,253}$)([a-z0-9-]+\.)+[a-z0-9-]{2,}$/.test(host) && host !== "localhost") continue;
    if (!out.includes(host)) out.push(host);
    if (out.length >= ALLOWED_DOMAINS_MAX) break;
  }
  return out;
}

/** True when the request's Origin (or Referer) host is one of the allowed sites or a subdomain of one. */
export function isOriginAllowed(allowed: string[], origin: string | null): boolean {
  if (allowed.length === 0) return true;
  if (!origin) return false;
  let host: string;
  try {
    host = new URL(origin).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return false;
  }
  return allowed.some((domain) => host === domain || host.endsWith(`.${domain}`));
}
