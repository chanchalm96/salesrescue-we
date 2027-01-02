import { addressNeedsDetail } from "@/lib/place-suggest";
import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { draftFromBody } from "@/lib/draft";
import { requestWooOrder, wooOrderBlocker } from "@/lib/woo-orders";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import {
  CALL_STATUSES,
  callStatusCounts,
  closedLeadCount, dueCallbackCount,
  LEAD_STATUSES,
  listLeads,
  noAnswerTries,
  listRiskyLeads,
  upsertLead,
  type CallStatus,
  type LeadStatus,
} from "@/lib/leads";

export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const url = new URL(request.url);
    if (url.searchParams.get("risk") === "1") {
      return json({ ok: true, leads: await listRiskyLeads(store.id) });
    }
    const status = textField(url.searchParams.get("status"), 40);
    if (status && status !== "delivery_issue" && !LEAD_STATUSES.includes(status as LeadStatus)) {
      throw new HttpError(400, "স্ট্যাটাস সঠিক নয়।");
    }
    const query = textField(url.searchParams.get("q"), 80);
    const call = textField(url.searchParams.get("call"), 20);
    if (call && !CALL_STATUSES.includes(call as CallStatus)) throw new HttpError(400, "কলের অবস্থা সঠিক নয়।");
    // assignee: "me" (a moderator's own orders), "none" (given to nobody) or a member id.
    const who = textField(url.searchParams.get("assignee"), 40);
    const assignee =
      who === "me" ? store.memberId : who === "none" ? "none" : /^[0-9a-f-]{36}$/i.test(who) ? who : null;
    // tries: under "ধরেনি", only leads called this many times (3 means 3 or more).
    const triesRaw = Number(url.searchParams.get("tries"));
    const tries = call === "no_answer" && [1, 2, 3].includes(triesRaw) ? triesRaw : null;
    const [leads, callCounts, dueCallbacks, closedCount, tryCounts] = await Promise.all([
      listLeads(store.id, status || null, query, call || null, assignee, tries),
      callStatusCounts(store.id, status || null, query, assignee),
      dueCallbackCount(store.id),
      closedLeadCount(store.id),
      call === "no_answer" ? noAnswerTries(store.id, status || null, query, assignee) : Promise.resolve({}),
    ]);
    // Flag short addresses on orders that aren't with a courier yet, so the shop asks for the thana on the call.
    const flagged = leads.map((lead) => ({
      ...lead,
      addressIncomplete: !lead.courierConsignmentId && lead.status !== "closed" && lead.status !== "blocked" && addressNeedsDetail(lead.address),
    }));
    return json({ ok: true, leads: flagged, callCounts, dueCallbacks, closedCount, tryCounts });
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
    let lead = saved.lead;
    let wooOrder: string | null = null;
    // "Make the Woo order when I save an order" is on: only for an order typed in the panel with a
    // website product, never for blocked or high-risk numbers (those still need a confirm call).
    const typed = draft.source === "manual" || draft.source === "paste";
    if (store.wcOrderOnSave && typed && lead && lead.status === "ordered" && !lead.wcOrderState && saved.risk.riskLevel !== "high" && !wooOrderBlocker(store, lead)) {
      const result = await requestWooOrder(store, lead.id).catch(() => null);
      if (result) {
        wooOrder = result.state;
        lead = result.lead ?? lead;
      }
    }
    return json({ ok: true, lead, risk: saved.risk, wooOrder });
  } catch (error) {
    return toErrorResponse(error);
  }
}
