import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { HttpError, json, toErrorResponse } from "@/lib/http";
import { rotateStoreApiKey } from "@/lib/stores";

export async function POST() {
  await connection();
  try {
    const store = await requireStore();
    const apiKey = await rotateStoreApiKey(store.id);
    if (!apiKey) throw new HttpError(500, "নতুন API কী তৈরি করা যায়নি।");
    return json({ ok: true, apiKey });
  } catch (error) {
    return toErrorResponse(error);
  }
}
