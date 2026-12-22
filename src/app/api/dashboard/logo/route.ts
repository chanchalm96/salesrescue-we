import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";
import { removeStoreLogo, saveStoreLogo } from "@/lib/store-logo";

/** Body: { image: "data:image/jpeg;base64,..." } */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    if (typeof body.image !== "string") throw new HttpError(400, "ছবি দিন।");
    const updatedAt = await saveStoreLogo(store.id, body.image);
    return json({ ok: true, logoUrl: `/api/public/logo/${store.id}?v=${new Date(updatedAt).getTime()}` });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE() {
  await connection();
  try {
    const store = await requireStore();
    await removeStoreLogo(store.id);
    return json({ ok: true, logoUrl: null });
  } catch (error) {
    return toErrorResponse(error);
  }
}
