import { connection } from "next/server";

import { json, toErrorResponse } from "@/lib/http";
import { checkAddress } from "@/lib/place-suggest";

/** Address suggestions for the order page and the panel: ?q=<address so far>. No personal data in or out. */
export async function GET(request: Request) {
  await connection();
  try {
    const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 300);
    return json({ ok: true, ...(await checkAddress(q)) }, 200, { "Cache-Control": "public, max-age=300" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
