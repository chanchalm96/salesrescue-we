import { connection } from "next/server";
import { startTotpSetup } from "@/lib/admin-auth";
import { json, toErrorResponse } from "@/lib/http";

/** First sign-in only: a fresh authenticator secret as a QR code. */
export async function POST() {
  await connection();
  try {
    return json({ ok: true, ...(await startTotpSetup()) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
