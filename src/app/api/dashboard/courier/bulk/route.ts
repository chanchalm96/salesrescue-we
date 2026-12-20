import { connection } from "next/server";
import { audit } from "@/lib/audit";
import { requireStore } from "@/lib/auth";
import { bookConfirmedLeads } from "@/lib/courier-booking";
import { json, toErrorResponse } from "@/lib/http";

/** "Send all confirmed leads to the courier". */
export async function POST() {
  await connection();
  try {
    const store = await requireStore();
    const { results, remaining } = await bookConfirmedLeads(store);
    const booked = results.filter((result) => result.ok).length;
    await audit({
      actor: { type: "store", id: store.id, label: store.name },
      action: "courier.bulk",
      storeId: store.id,
      details: { booked, failed: results.length - booked },
    }).catch(() => undefined);
    return json({ ok: true, booked, results, remaining });
  } catch (error) {
    return toErrorResponse(error);
  }
}
