import { connection } from "next/server";
import { adminActor, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";
import { setPromoActive } from "@/lib/promo";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = await readJson(request);
    const promo = await setPromoActive(id, body.isActive === true);
    if (!promo) throw new HttpError(404, "কোড পাওয়া যায়নি।");
    await audit({ actor: adminActor(admin), action: promo.isActive ? "promo.enable" : "promo.disable", targetType: "promo", targetId: promo.id, details: { code: promo.code }, request });
    return json({ ok: true, promo });
  } catch (error) {
    return toErrorResponse(error);
  }
}
