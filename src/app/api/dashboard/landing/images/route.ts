import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";
import { saveImage } from "@/lib/landing/pages";

/** Body: { image: "data:image/jpeg;base64,..." } (the browser shrinks it first). */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    if (typeof body.image !== "string") throw new HttpError(400, "ছবি দিন।");
    const id = await saveImage(store.id, body.image);
    return json({ ok: true, id });
  } catch (error) {
    return toErrorResponse(error);
  }
}
