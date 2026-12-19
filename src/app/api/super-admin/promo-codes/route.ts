import { connection } from "next/server";
import { adminActor, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { HttpError, json, optionalText, readJson, textField, toErrorResponse } from "@/lib/http";
import { cleanPromoCode, createPromoCode, listPromoCodes } from "@/lib/promo";

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    return json({ ok: true, promoCodes: await listPromoCodes() });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const admin = await requireAdmin();
    const body = await readJson(request);
    const maxRaw = String(body.maxUses ?? "").trim();
    const maxUses = maxRaw === "" ? null : Number(maxRaw);
    if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100000)) {
      throw new HttpError(400, "কতবার ব্যবহার করা যাবে, সঠিক সংখ্যা দিন।");
    }
    const expiresRaw = textField(body.expiresAt, 20);
    let expiresAt: string | null = null;
    if (expiresRaw) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(expiresRaw)) throw new HttpError(400, "মেয়াদের তারিখ সঠিক নয়।");
      expiresAt = new Date(`${expiresRaw}T23:59:59+06:00`).toISOString();
    }
    const promo = await createPromoCode({
      code: cleanPromoCode(body.code),
      percentOff: Number(body.percentOff),
      maxUses,
      expiresAt,
      note: optionalText(body.note, 200),
    });
    await audit({ actor: adminActor(admin), action: "promo.create", targetType: "promo", targetId: promo.id, details: { code: promo.code, percentOff: promo.percentOff, maxUses, expiresAt }, request });
    return json({ ok: true, promo });
  } catch (error) {
    return toErrorResponse(error);
  }
}
