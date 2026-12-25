import { connection } from "next/server";
import { adminActor, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { addTutorial, listTutorials, removeTutorial, updateTutorial } from "@/lib/tutorials";

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    return json({ ok: true, tutorials: await listTutorials(false) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const admin = await requireAdmin();
    const body = await readJson(request);
    const tutorial = await addTutorial({ link: textField(body.link, 300), titleBn: textField(body.titleBn, 200), titleEn: textField(body.titleEn, 200) });
    await audit({ actor: adminActor(admin), action: "tutorial.add", details: { youtubeId: tutorial.youtubeId, title: tutorial.titleBn }, request });
    return json({ ok: true, tutorials: await listTutorials(false) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  await connection();
  try {
    await requireAdmin();
    const body = await readJson(request);
    const id = textField(body.id, 60);
    if (!id) throw new HttpError(400, "ভিডিও পাওয়া যায়নি।");
    await updateTutorial(id, {
      titleBn: typeof body.titleBn === "string" ? body.titleBn : undefined,
      titleEn: typeof body.titleEn === "string" ? body.titleEn : undefined,
      active: typeof body.active === "boolean" ? body.active : undefined,
      move: body.move === "up" || body.move === "down" ? body.move : undefined,
    });
    return json({ ok: true, tutorials: await listTutorials(false) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  await connection();
  try {
    const admin = await requireAdmin();
    const id = new URL(request.url).searchParams.get("id") ?? "";
    if (!id) throw new HttpError(400, "ভিডিও পাওয়া যায়নি।");
    await removeTutorial(id);
    await audit({ actor: adminActor(admin), action: "tutorial.remove", details: { id }, request });
    return json({ ok: true, tutorials: await listTutorials(false) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
