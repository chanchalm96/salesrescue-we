import { connection } from "next/server";
import { cookies } from "next/headers";
import { confirmTotpSetup, TRUST_COOKIE, trustCookieOptions, trustThisDevice } from "@/lib/admin-auth";
import { boolField } from "@/lib/http";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";

export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const code = typeof body.code === "string" ? body.code.slice(0, 20) : "";
    if (!code.trim()) throw new HttpError(400, "অ্যাপের ৬ সংখ্যার কোড দিন।");
    const { admin, recoveryCodes } = await confirmTotpSetup(request, code);
    if (boolField(body.remember, false)) {
      (await cookies()).set(TRUST_COOKIE, await trustThisDevice(request, admin), trustCookieOptions());
    }
    return json({ ok: true, recoveryCodes });
  } catch (error) {
    return toErrorResponse(error);
  }
}
