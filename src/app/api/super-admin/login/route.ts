import { cookies } from "next/headers";
import { connection } from "next/server";
import { ADMIN_COOKIE, adminCookieOptions, loginAdmin, TRUST_COOKIE } from "@/lib/admin-auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";

/** Step 1 of 2. The session it creates opens nothing until the authenticator code passes. */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const email = textField(body.email, 160).toLowerCase();
    const password = typeof body.password === "string" ? body.password.slice(0, 200) : "";
    if (!email || !password) throw new HttpError(400, "ইমেইল আর পাসওয়ার্ড দিন।");
    const jar = await cookies();
    const { token, hasTotp, trusted } = await loginAdmin(request, email, password, jar.get(TRUST_COOKIE)?.value);
    jar.set(ADMIN_COOKIE, token, adminCookieOptions());
    return json({ ok: true, next: trusted ? "done" : hasTotp ? "verify" : "setup" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
