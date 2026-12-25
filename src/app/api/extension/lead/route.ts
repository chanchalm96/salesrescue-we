import { connection } from "next/server";
import { draftFromBody } from "@/lib/draft";
import { extensionCors, requireExtensionStore, withCors } from "@/lib/extension";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { upsertLead } from "@/lib/leads";

/** Saves a customer seen in Messenger or Business Suite as a lead, like the panel's paste box. */
export async function POST(request: Request) {
  await connection();
  const cors = extensionCors(request);
  try {
    const store = await requireExtensionStore(request);
    const body = await readJson(request);
    const saved = await upsertLead(store, draftFromBody(body, "extension", "incomplete"));
    return json({ ok: true, leadId: saved.lead.id, status: saved.lead.status }, 200, cors);
  } catch (error) {
    return withCors(toErrorResponse(error), cors);
  }
}

export function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: extensionCors(request) });
}
