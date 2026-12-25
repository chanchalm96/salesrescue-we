/**
 * Browser side of ad tracking (order page and landing pages). Remembers the last ad click
 * (fbclid and utm_* from the link) for 7 days, and sends it with the order together with
 * Facebook's _fbc/_fbp cookies. The server adds the IP and browser.
 */
const KEY = "sr_ad";
const DAYS = 7;
const PARAMS = ["fbclid", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

type Stored = Partial<Record<(typeof PARAMS)[number], string>> & { at?: number; url?: string };

export function rememberAdClick(key: string = KEY): void {
  try {
    const query = new URLSearchParams(window.location.search);
    if (!PARAMS.some((p) => query.get(p))) return;
    const saved: Stored = { at: Date.now(), url: window.location.href.slice(0, 500) };
    for (const p of PARAMS) {
      const value = query.get(p);
      if (value) saved[p] = value.slice(0, 300);
    }
    window.localStorage.setItem(key, JSON.stringify(saved));
  } catch {
    // storage blocked: the order still goes through
  }
}

function cookie(name: string): string | undefined {
  const hit = document.cookie.split("; ").find((c) => c.startsWith(`${name}=`));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : undefined;
}

export function adClickForOrder(key: string = KEY): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const saved = JSON.parse(window.localStorage.getItem(key) || "{}") as Stored;
    if (saved.at && Date.now() - saved.at < DAYS * 86400000) {
      for (const p of PARAMS) if (saved[p]) out[p] = saved[p] as string;
      if (saved.url) out.url = saved.url;
    }
  } catch {
    // ignore
  }
  try {
    const fbc = cookie("_fbc") || (out.fbclid ? `fb.1.${Date.now()}.${out.fbclid}` : undefined);
    const fbp = cookie("_fbp");
    if (fbc) out.fbc = fbc;
    if (fbp) out.fbp = fbp;
    if (!out.url) out.url = window.location.href.slice(0, 500);
  } catch {
    // ignore
  }
  return out;
}
