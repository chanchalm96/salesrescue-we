import { connection } from "next/server";
import { verifyAdminMfa } from "@/lib/admin-auth";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";

/** Step 2 of 2: the 6-digit authenticator code, or one recovery code. */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const code = typeof body.code === "string" ? body.code.slice(0, 40) : "";
    if (!code.trim()) throw new HttpError(400, "কোড দিন।");
    const result = await verifyAdminMfa(request, code);
    return json({ ok: true, ...result });
  } catch (error) {
    return toErrorResponse(error);
  }
}
