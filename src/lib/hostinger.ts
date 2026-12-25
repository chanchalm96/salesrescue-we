import "server-only";

/**
 * Parks shop domains on our own Hostinger website, so they open the SalesRescue app.
 * Needs HOSTINGER_API_TOKEN (set by the owner in hPanel); without it, connect requests go to
 * the support inbox and are done by hand in hPanel ("Parked domains").
 */
const API = "https://developers.hostinger.com/api/hosting/v1";
const ACCOUNT = process.env.HOSTINGER_USERNAME || "u760393692";
const WEBSITE = process.env.HOSTINGER_WEBSITE || "salesrescue.com";
/** The hosting server shops point their A record to. */
export const SERVER_IP = process.env.HOSTINGER_SERVER_IP || "195.35.62.72";

export function hostingerConfigured(): boolean {
  return Boolean(process.env.HOSTINGER_API_TOKEN);
}

async function call(method: string, path: string, body?: unknown): Promise<{ ok: boolean; status: number; text: string }> {
  const response = await fetch(`${API}/accounts/${ACCOUNT}/websites/${WEBSITE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.HOSTINGER_API_TOKEN}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  return { ok: response.ok, status: response.status, text: (await response.text()).slice(0, 300) };
}

/** True when the domain is parked (or already was). */
export async function parkDomain(domain: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const r = await call("POST", "/parked-domains", { parked_domain: domain });
    if (r.ok || /already/i.test(r.text)) return { ok: true };
    return { ok: false, error: `Hostinger ${r.status}: ${r.text}` };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export async function unparkDomain(domain: string): Promise<void> {
  await call("DELETE", `/parked-domains/${encodeURIComponent(domain)}`).catch(() => undefined);
}
