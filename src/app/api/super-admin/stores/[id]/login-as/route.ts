import { cookies } from "next/headers";
import { connection } from "next/server";
import { adminActor, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { HttpError, json, optionalText, readJson, toErrorResponse } from "@/lib/http";
import { findStoreById } from "@/lib/stores";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IMPERSONATION_MINUTES = 30;

/**
 * Opens a shop's own dashboard in this browser. The session is marked as the admin's (the
 * dashboard shows a banner), lasts 30 minutes and is written to the audit log with the reason.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    if (!UUID.test(id)) throw new HttpError(404, "দোকান পাওয়া যায়নি।");
    const store = await findStoreById(id);
    if (!store) throw new HttpError(404, "দোকান পাওয়া যায়নি।");
    const body = await readJson(request).catch(() => ({}) as Record<string, unknown>);
    const reason = optionalText((body as Record<string, unknown>).reason, 200);
    const token = await createSession(store.id, { impersonatorAdminId: admin.id, minutes: IMPERSONATION_MINUTES });
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, { ...sessionCookieOptions(), maxAge: IMPERSONATION_MINUTES * 60 });
    await audit({
      actor: adminActor(admin),
      action: "store.login_as",
      storeId: store.id,
      targetType: "store",
      targetId: store.id,
      details: { storeName: store.name, reason, minutes: IMPERSONATION_MINUTES },
      request,
    });
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
