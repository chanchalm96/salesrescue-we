import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { draftFromBody } from "@/lib/draft";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { LEAD_STATUSES, listLeads, upsertLead, type LeadStatus } from "@/lib/leads";

export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const url = new URL(request.url);
    const status = textField(url.searchParams.get("status"), 40);
    if (status && !LEAD_STATUSES.includes(status as LeadStatus)) {
      throw new HttpError(400, "স্ট্যাটাস সঠিক নয়।");
    }
    const leads = await listLeads(store.id, status || null, textField(url.searchParams.get("q"), 80));
    return json({ ok: true, leads });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    const statusRaw = textField(body.status, 40) || "incomplete";
    if (!LEAD_STATUSES.includes(statusRaw as LeadStatus)) throw new HttpError(400, "স্ট্যাটাস সঠিক নয়।");
    const draft = draftFromBody(body, textField(body.source, 40) || "manual", statusRaw as LeadStatus);
    const saved = await upsertLead(store, draft);
    return json({ ok: true, lead: saved.lead, risk: saved.risk });
  } catch (error) {
    return toErrorResponse(error);
  }
}
