import { connection } from "next/server";
import { audit } from "@/lib/audit";
import { requireStore } from "@/lib/auth";
import { linkParcel, setParcelCharge, setSupplierCost } from "@/lib/courier-booking";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";

/** Empty means "not set"; otherwise a whole taka amount within the limit. */
function money(raw: unknown, max: number, label: string): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > max) throw new HttpError(400, label);
  return Math.round(value);
}

/**
 * A lead's parcel money: "link" puts a parcel booked in the courier's own app on the lead, "charge"
 * sets its courier charge, "supplier" sets what the shop paid its supplier for the order.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const store = await requireStore();
    const { id } = await context.params;
    const body = await readJson(request);
    const action = textField(body.action, 20);
    let lead;
    if (action === "link") {
      const cod = money(body.cod, 500_000, "COD টাকার পরিমাণ ঠিক নেই।");
      lead = await linkParcel(store, id, {
        consignmentId: textField(body.consignmentId, 60),
        cod: cod === null ? undefined : cod,
        charge: money(body.charge, 50_000, "চার্জের পরিমাণ ঠিক নেই।"),
      });
      await audit({
        actor: { type: "store", id: store.id, label: store.name },
        action: "lead.courier_link",
        storeId: store.id,
        targetType: "lead",
        targetId: id,
        details: { consignment: lead?.courierConsignmentId ?? null },
      }).catch(() => undefined);
    } else if (action === "charge") {
      lead = await setParcelCharge(store.id, id, money(body.charge, 50_000, "চার্জের পরিমাণ ঠিক নেই।"));
    } else if (action === "supplier") {
      lead = await setSupplierCost(store.id, id, money(body.supplierCost, 10_000_000, "সাপ্লায়ারের দামটা ঠিক নেই।"));
    } else {
      throw new HttpError(400, "অনুরোধটি বোঝা যায়নি।");
    }
    return json({ ok: true, lead });
  } catch (error) {
    return toErrorResponse(error);
  }
}
