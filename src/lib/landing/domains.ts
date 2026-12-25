import "server-only";

import { promises as dns } from "node:dns";
import { getSql } from "@/lib/db";
import { hostingerConfigured, parkDomain, SERVER_IP, unparkDomain } from "@/lib/hostinger";
import { HttpError } from "@/lib/http";
import { sendMail, SUPPORT_EMAIL } from "@/lib/mailer";
import type { StoreRecord } from "@/lib/stores";

export type DomainStatus = "waiting" | "requested" | "active";
export type LandingDomain = {
  domain: string;
  pageId: string | null;
  status: DomainStatus;
  note: string | null;
  checkedAt: string | null;
  /** What to put in the shop's DNS. */
  record: { type: "A"; name: string; value: string };
  /** Every record to add: a bare domain also needs www, so the lock covers both addresses. */
  records: { type: "A"; name: string; value: string }[];
};

const OUR_HOSTS = /(^|\.)salesrescue\.com$|hostingersite\.com$|hstgr\.(io|net)$/;

/** "https://www.Order.MyShop.com/x" -> "order.myshop.com"; null when it is not a usable domain. */
export function normalizeDomain(input: string): string | null {
  let d = input.trim().toLowerCase();
  d = d.replace(/^[a-z]+:\/\//, "").split(/[/?#]/)[0].replace(/:\d+$/, "").replace(/\.$/, "");
  if (d.startsWith("www.")) d = d.slice(4);
  if (d.length > 253 || !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(d)) return null;
  if (OUR_HOSTS.test(d)) return null;
  return d;
}

/** The DNS "name" field: "@" for the bare domain, else the part before it (order.myshop.com -> "order"). */
function recordName(domain: string): string {
  const parts = domain.split(".");
  // Two-label endings like .com.bd keep three labels for the bare domain.
  const base = /\.(com|net|org|edu|gov|co|info)\.[a-z]{2}$/.test(domain) ? 3 : 2;
  return parts.length <= base ? "@" : parts.slice(0, parts.length - base).join(".");
}

function toDomain(row: Record<string, unknown>): LandingDomain {
  const domain = String(row.domain);
  return {
    domain,
    pageId: row.page_id ? String(row.page_id) : null,
    status: (row.status as DomainStatus) ?? "waiting",
    note: row.note ? String(row.note) : null,
    checkedAt: row.checked_at ? new Date(String(row.checked_at)).toISOString() : null,
    record: { type: "A", name: recordName(domain), value: SERVER_IP },
    records:
      recordName(domain) === "@"
        ? [
            { type: "A", name: "@", value: SERVER_IP },
            { type: "A", name: "www", value: SERVER_IP },
          ]
        : [{ type: "A", name: recordName(domain), value: SERVER_IP }],
  };
}

export async function getDomain(storeId: string): Promise<LandingDomain | null> {
  const rows = (await getSql().query(`SELECT * FROM landing_domains WHERE store_id = $1`, [storeId])) as Record<string, unknown>[];
  return rows[0] ? toDomain(rows[0]) : null;
}

export async function saveDomain(storeId: string, input: { domain?: unknown; pageId?: unknown }): Promise<LandingDomain> {
  const sql = getSql();
  const current = await getDomain(storeId);
  const pageId = typeof input.pageId === "string" && input.pageId ? input.pageId : null;
  if (pageId) {
    const own = (await sql.query(`SELECT 1 FROM landing_pages WHERE id = $1 AND store_id = $2`, [pageId, storeId])) as unknown[];
    if (!own.length) throw new HttpError(400, "পেজটা পাওয়া যায়নি।");
  }
  const domain = input.domain === undefined && current ? current.domain : normalizeDomain(String(input.domain ?? ""));
  if (!domain) throw new HttpError(400, "ডোমেইনটা ঠিক নেই। যেমন লিখুন: order.myshop.com");

  if (current && current.domain === domain) {
    await sql.query(`UPDATE landing_domains SET page_id = $2 WHERE store_id = $1`, [storeId, pageId]);
  } else {
    const taken = (await sql.query(`SELECT 1 FROM landing_domains WHERE domain = $1 AND store_id <> $2`, [domain, storeId])) as unknown[];
    if (taken.length) throw new HttpError(409, "এই ডোমেইনটা অন্য একটা দোকানে লাগানো আছে।");
    if (current?.status === "active") await unparkDomain(current.domain);
    await sql.query(
      `INSERT INTO landing_domains (store_id, domain, page_id, status) VALUES ($1, $2, $3, 'waiting')
       ON CONFLICT (store_id) DO UPDATE SET domain = $2, page_id = $3, status = 'waiting', note = NULL, checked_at = NULL`,
      [storeId, domain, pageId],
    );
  }
  return (await getDomain(storeId))!;
}

async function pointsHere(domain: string): Promise<boolean> {
  const ips = await dns.resolve4(domain).catch(() => [] as string[]);
  return ips.includes(SERVER_IP);
}

/** Our app answers on the domain (it was parked, by API or by hand in hPanel). */
async function servedHere(domain: string): Promise<boolean> {
  try {
    // The proxy answers this path on any shop domain that reaches us (headers get dropped by the CDN, a body does not).
    const response = await fetch(`https://${domain}/_sr/landing-check`, { redirect: "manual", signal: AbortSignal.timeout(10_000), cache: "no-store" });
    if (!response.ok) return false;
    return (await response.text()).trim() === `sr-landing:${domain}`;
  } catch {
    return false;
  }
}

/** Checks the shop's DNS and, when it points here, connects the domain. */
export async function checkDomain(store: StoreRecord): Promise<LandingDomain> {
  const current = await getDomain(store.id);
  if (!current) throw new HttpError(404, "আগে ডোমেইন লিখে সেভ করুন।");
  if (current.status === "active") return current;
  const sql = getSql();
  const set = (status: DomainStatus, note: string | null) =>
    sql.query(`UPDATE landing_domains SET status = $2, note = $3, checked_at = now() WHERE store_id = $1`, [store.id, status, note]);

  if (await servedHere(current.domain)) {
    await set("active", null);
    return (await getDomain(store.id))!;
  }
  if (!(await pointsHere(current.domain))) {
    await set("waiting", "dns");
    return (await getDomain(store.id))!;
  }
  if (hostingerConfigured()) {
    const parked = await parkDomain(current.domain);
    if (parked.ok) {
      await set("active", null);
      return (await getDomain(store.id))!;
    }
    console.error("[domains] park failed", current.domain, parked.error);
  }
  if (current.status !== "requested") {
    await sendMail({
      to: SUPPORT_EMAIL,
      subject: `ডোমেইন জুড়তে হবে: ${current.domain}`,
      text: `দোকান "${store.name}" (${store.slug}) তাদের ডোমেইন ${current.domain} আমাদের সার্ভারে পয়েন্ট করেছে।\n\nhPanel → salesrescue.com → Parked domains-এ ${current.domain} যোগ করুন। দোকান "চেক করুন" চাপলে নিজে থেকেই চালু হয়ে যাবে।`,
    }).catch((error) => console.error("[domains] mail failed", error));
  }
  await set("requested", null);
  return (await getDomain(store.id))!;
}

export async function removeDomain(storeId: string): Promise<void> {
  const current = await getDomain(storeId);
  if (!current) return;
  if (current.status === "active") await unparkDomain(current.domain);
  await getSql().query(`DELETE FROM landing_domains WHERE store_id = $1`, [storeId]);
}

/** For the public route: the shop behind a host name, when its domain is connected. */
export async function findDomainByHost(host: string): Promise<{ storeId: string; pageId: string | null } | null> {
  const domain = normalizeDomain(host);
  if (!domain) return null;
  const rows = (await getSql().query(
    `SELECT store_id, page_id FROM landing_domains WHERE domain = $1 AND status IN ('active', 'requested')`,
    [domain],
  )) as { store_id: string; page_id: string | null }[];
  return rows[0] ? { storeId: rows[0].store_id, pageId: rows[0].page_id } : null;
}
