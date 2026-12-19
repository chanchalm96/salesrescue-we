import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { json, toErrorResponse } from "@/lib/http";
import { newLeadsSince } from "@/lib/leads";

/** Polled by an open shop panel: which leads arrived since the last check. */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const since = new URL(request.url).searchParams.get("since");
    return json({ ok: true, ...(await newLeadsSince(store.id, since)) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
