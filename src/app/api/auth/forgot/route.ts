import { connection } from "next/server";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { requestPasswordReset } from "@/lib/password-reset";

/** Body: { identifier } — the shop's email or mobile number. */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const identifier = textField(body.identifier, 160).trim();
    if (!identifier) throw new HttpError(400, "ইমেইল বা মোবাইল নম্বর দিন।");
    const result = await requestPasswordReset(request, identifier);
    return json({ ok: true, channel: result.channel });
  } catch (error) {
    return toErrorResponse(error);
  }
}
