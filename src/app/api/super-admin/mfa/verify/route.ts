import { connection } from "next/server";
import { cookies } from "next/headers";
import { verifyAdminMfa, TRUST_COOKIE, trustCookieOptions, trustThisDevice } from "@/lib/admin-auth";
import { boolField } from "@/lib/http";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";

/** Step 2 of 2: the 6-digit authenticator code, or one recovery code. */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const code = typeof body.code === "string" ? body.code.slice(0, 40) : "";
    if (!code.trim()) throw new HttpError(400, "কোড দিন।");
    const { admin, ...result } = await verifyAdminMfa(request, code);
    if (boolField(body.remember, false)) {
      (await cookies()).set(TRUST_COOKIE, await trustThisDevice(request, admin), trustCookieOptions());
    }
    return json({ ok: true, ...result });
  } catch (error) {
    return toErrorResponse(error);
  }
}
