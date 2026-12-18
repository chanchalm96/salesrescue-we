import { cookies } from "next/headers";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { HttpError, json, toErrorResponse } from "@/lib/http";
import { findStoreById } from "@/lib/stores";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Opens a shop's own dashboard in this browser so the admin can see and change what the owner sees. */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    await requireAdmin();
    const { id } = await context.params;
    if (!UUID.test(id)) throw new HttpError(404, "দোকান পাওয়া যায়নি।");
    const store = await findStoreById(id);
    if (!store) throw new HttpError(404, "দোকান পাওয়া যায়নি।");
    const token = await createSession(store.id);
    const jar = await cookies();
    // A short session: enough to look around, not a lasting login on the admin's browser.
    jar.set(SESSION_COOKIE, token, { ...sessionCookieOptions(), maxAge: 2 * 60 * 60 });
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
