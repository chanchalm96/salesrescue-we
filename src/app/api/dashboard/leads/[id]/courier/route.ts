import { connection } from "next/server";
import { audit } from "@/lib/audit";
import { requireStore } from "@/lib/auth";
import { bookLeadCourier } from "@/lib/courier-booking";
import { json, optionalText, readJson, toErrorResponse } from "@/lib/http";

/** "Send to courier" on one lead; the dialog may correct name, phone, address and COD first. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const store = await requireStore();
    const { id } = await context.params;
    const body = await readJson(request);
    const cod = body.cod === undefined || body.cod === null || body.cod === "" ? undefined : Number(body.cod);
    const lead = await bookLeadCourier(store, id, {
      name: optionalText(body.name, 100) ?? undefined,
      phone: optionalText(body.phone, 20) ?? undefined,
      address: optionalText(body.address, 250) ?? undefined,
      cod: cod === undefined || Number.isNaN(cod) ? undefined : cod,
      note: optionalText(body.note, 250),
      altPhone: optionalText(body.altPhone, 20),
      cityId: Number.isInteger(Number(body.cityId)) && Number(body.cityId) > 0 ? Number(body.cityId) : null,
      zoneId: Number.isInteger(Number(body.zoneId)) && Number(body.zoneId) > 0 ? Number(body.zoneId) : null,
    });
    await audit({
      actor: { type: "store", id: store.id, label: store.name },
      action: "lead.courier_book",
      storeId: store.id,
      targetType: "lead",
      targetId: id,
      details: { consignment: lead?.courierConsignmentId ?? null },
    }).catch(() => undefined);
    return json({ ok: true, lead });
  } catch (error) {
    return toErrorResponse(error);
  }
}
