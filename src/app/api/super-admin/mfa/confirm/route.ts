import { connection } from "next/server";
import { confirmTotpSetup } from "@/lib/admin-auth";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";

export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const code = typeof body.code === "string" ? body.code.slice(0, 20) : "";
    if (!code.trim()) throw new HttpError(400, "অ্যাপের ৬ সংখ্যার কোড দিন।");
    return json({ ok: true, ...(await confirmTotpSetup(request, code)) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
