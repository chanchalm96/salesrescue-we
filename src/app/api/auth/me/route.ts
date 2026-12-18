import { connection } from "next/server";
import { getCurrentStore } from "@/lib/auth";
import { json, toErrorResponse } from "@/lib/http";
import { sessionStore } from "@/lib/stores";

export async function GET() {
  await connection();
  try {
    const store = await getCurrentStore();
    if (!store) return json({ ok: true, store: null });
    return json({ ok: true, store: sessionStore(store) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
