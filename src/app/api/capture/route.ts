import { connection } from "next/server";
import { ingestCapture } from "@/lib/capture";
import { buyerRiskView, customerRiskView } from "@/lib/customer-risk";
import { corsJson, readJson, toErrorResponse } from "@/lib/http";

export function OPTIONS() {
  return corsJson({ ok: true });
}

export async function POST(request: Request) {
  await connection();
  try {
    const saved = await ingestCapture(await readJson(request), request);
    return corsJson({
      ...buyerRiskView(customerRiskView(saved.store, saved.risk)),
      leadId: saved.lead.id,
      status: saved.lead.status,
    });
  } catch (error) {
    return toErrorResponse(error, true);
  }
}
