import { connection } from "next/server";
import { adminActor, requireAdmin } from "@/lib/admin-auth";
import { getAnnouncement, saveAnnouncement } from "@/lib/announcement";
import { audit } from "@/lib/audit";
import { HttpError, boolField, json, readJson, textField, toErrorResponse } from "@/lib/http";

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    return json({ ok: true, announcement: await getAnnouncement() });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  await connection();
  try {
    const admin = await requireAdmin();
    const body = await readJson(request);
    const active = boolField(body.active, false);
    const textBn = textField(body.textBn, 300);
    const textEn = textField(body.textEn, 300);
    if (active && textBn.length < 3) throw new HttpError(400, "ঘোষণার বাংলা লেখা দিন।");
    const announcement = await saveAnnouncement({ active, tone: body.tone === "warning" ? "warning" : "info", textBn, textEn });
    await audit({ actor: adminActor(admin), action: "settings.announcement_update", details: { active, tone: announcement.tone, textBn }, request });
    return json({ ok: true, announcement });
  } catch (error) {
    return toErrorResponse(error);
  }
}
