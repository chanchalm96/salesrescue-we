import "server-only";

import { isOriginAllowed, parseAllowedDomains } from "@/lib/allowed-domains";
import { hashIp, requestClientIp } from "@/lib/courier-access";
import { buyerIpHash } from "@/lib/buyer-ip";
import { getSql } from "@/lib/db";
import { draftFromBody } from "@/lib/draft";
import { HttpError, textField } from "@/lib/http";
import { findRecentPlacedLead, upsertLead, type LeadRecord } from "@/lib/leads";
import { findStoreByApiKey, type StoreRecord } from "@/lib/stores";
import { evaluateOrderRisk, type RiskEvaluation } from "@/lib/risk-engine";

export async function saveCaptureLead(
  store: StoreRecord,
  body: Record<string, unknown>,
  source: string,
  options?: { existingId?: string; ipHash?: string },
): Promise<{ lead: LeadRecord; risk: RiskEvaluation }> {
  const draft = draftFromBody(body, source, "incomplete");
  if (source === "test") draft.smsStatus = "skipped";
  if (!options?.existingId && draft.phoneNormalized) {
    // The snippet can still send the checkout form after the order went through (the order
    // hook is faster). Don't open a new "incomplete" lead, or the buyer would get a reminder SMS.
    const placed = await findRecentPlacedLead(store.id, draft.phoneNormalized);
    if (placed) {
      const risk = await evaluateOrderRisk({
        store,
        phoneNormalized: draft.phoneNormalized,
        isDhaka: draft.isDhaka,
        excludeLeadId: placed.id,
        ipHash: options?.ipHash,
      });
      return { lead: placed, risk };
    }
  }
  return upsertLead(store, draft, options);
}

/** Public snippet/webhook ingest. `source: "test"` is reserved for the dashboard button. */
// Generous: many mobile customers in Bangladesh share one carrier IP.
const CAPTURES_PER_IP_HOUR = 600;

/** Stops one visitor (or a script) from flooding a shop with fake leads. */
async function checkCaptureRate(store: StoreRecord, request: Request, buyerIp?: string): Promise<void> {
  const hour = new Date().toISOString().slice(0, 13);
  const sql = getSql();
  const rows = await sql.query(
    `INSERT INTO public_rate_limits (ip_hash, day_key, count)
     VALUES ($1, $2, 1)
     ON CONFLICT (ip_hash, day_key)
     DO UPDATE SET count = public_rate_limits.count + 1
     WHERE public_rate_limits.count < $3
     RETURNING count`,
    [hashIp(buyerIp || requestClientIp(request)), `cap:${store.id}:${hour}`, CAPTURES_PER_IP_HOUR],
  );
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpError(429, "অনেক বেশি অনুরোধ। কিছুক্ষণ পরে আবার চেষ্টা করুন।");
  }
}

export async function ingestCapture(body: Record<string, unknown>, request?: Request): Promise<{
  store: StoreRecord;
  lead: LeadRecord;
  risk: RiskEvaluation;
}> {
  const apiKey = textField(body.apiKey, 160);
  if (!apiKey) throw new HttpError(401, "API কী সঠিক নয়।");
  const store = await findStoreByApiKey(apiKey);
  if (!store) throw new HttpError(401, "API কী সঠিক নয়।");
  if (request) {
    const allowed = parseAllowedDomains(store.allowedDomains);
    const origin = request.headers.get("origin") || request.headers.get("referer");
    if (!isOriginAllowed(allowed, origin)) {
      throw new HttpError(403, "এই ওয়েবসাইট থেকে লিড নেওয়ার অনুমতি নেই।");
    }
    await checkCaptureRate(store, request);
  }
  let source = textField(body.source, 40) || "snippet";
  if (source === "test") source = "snippet";
  const saved = await saveCaptureLead(store, body, source, { ipHash: request ? buyerIpHash(requestClientIp(request)) : undefined });
  return { store, ...saved };
}

/**
 * The WooCommerce plugin (2.3+) sends the checkout from the shop's own server, so the API key
 * never reaches the buyer's browser. The store is already known from the key header; the buyer's
 * IP comes from the plugin for the flood limit.
 */
export async function ingestPluginCapture(
  store: StoreRecord,
  body: Record<string, unknown>,
  request: Request,
): Promise<{ store: StoreRecord; lead: LeadRecord; risk: RiskEvaluation }> {
  const buyerIp = textField(body.buyerIp, 60).replace(/[^0-9a-fA-F:.]/g, "") || undefined;
  await checkCaptureRate(store, request, buyerIp);
  const saved = await saveCaptureLead(store, body, "snippet", { ipHash: buyerIpHash(buyerIp) });
  return { store, ...saved };
}
