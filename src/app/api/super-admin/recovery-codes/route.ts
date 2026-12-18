import { connection } from "next/server";
import { recoveryCodesLeft, regenerateRecoveryCodes, requireAdmin } from "@/lib/admin-auth";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";

export async function GET() {
  await connection();
  try {
    const admin = await requireAdmin();
    return json({ ok: true, left: await recoveryCodesLeft(admin) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** New recovery codes (old ones stop working). Needs a current authenticator code. */
export async function POST(request: Request) {
  await connection();
  try {
    const admin = await requireAdmin();
    const body = await readJson(request);
    const code = typeof body.code === "string" ? body.code.slice(0, 20) : "";
    if (!code.trim()) throw new HttpError(400, "অ্যাপের ৬ সংখ্যার কোড দিন।");
    return json({ ok: true, recoveryCodes: await regenerateRecoveryCodes(request, admin, code) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
