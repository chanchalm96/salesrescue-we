import "server-only";

import { draftFromBody } from "@/lib/draft";
import { HttpError, textField } from "@/lib/http";
import { upsertLead, type LeadRecord } from "@/lib/leads";
import { findStoreByApiKey, type StoreRecord } from "@/lib/stores";
import type { RiskEvaluation } from "@/lib/risk-engine";

export async function saveCaptureLead(
  store: StoreRecord,
  body: Record<string, unknown>,
  source: string,
  options?: { existingId?: string },
): Promise<{ lead: LeadRecord; risk: RiskEvaluation }> {
  const draft = draftFromBody(body, source, "incomplete");
  if (source === "test") draft.smsStatus = "skipped";
  return upsertLead(store, draft, options);
}

/** Public snippet/webhook ingest. `source: "test"` is reserved for the dashboard button. */
export async function ingestCapture(body: Record<string, unknown>): Promise<{
  store: StoreRecord;
  lead: LeadRecord;
  risk: RiskEvaluation;
}> {
  const apiKey = textField(body.apiKey, 160);
  if (!apiKey) throw new HttpError(401, "API কী সঠিক নয়।");
  const store = await findStoreByApiKey(apiKey);
  if (!store) throw new HttpError(401, "API কী সঠিক নয়।");
  let source = textField(body.source, 40) || "snippet";
  if (source === "test") source = "snippet";
  const saved = await saveCaptureLead(store, body, source);
  return { store, ...saved };
}
