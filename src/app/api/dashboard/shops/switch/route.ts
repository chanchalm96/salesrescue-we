import { cookies } from "next/headers";
import { connection } from "next/server";
import { createSession, destroySession, requireStore, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { assertShopOwner, switchTarget } from "@/lib/shops";

/** Opens another of the owner's shops: a new login for that shop replaces this one (web and app). */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    assertShopOwner(store);
    const body = await readJson(request);
    const id = textField(body.storeId, 40);
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(400, "দোকান বাছুন।");
    if (id === store.id) return json({ ok: true, storeId: id });
    const target = await switchTarget(store, id);
    const jar = await cookies();
    const old = jar.get(SESSION_COOKIE)?.value;
    const token = await createSession(target);
    jar.set(SESSION_COOKIE, token, sessionCookieOptions());
    await destroySession(old);
    return json({ ok: true, storeId: target });
  } catch (error) {
    return toErrorResponse(error);
  }
}
