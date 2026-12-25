import { connection } from "next/server";
import { loginStore, requireStore } from "@/lib/auth";
import { UPGRADE_MESSAGE } from "@/lib/billing";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { assertShopOwner, canLinkShops, linkShop, listShops, unlinkShop } from "@/lib/shops";

/** The owner's shops (for the switcher) and whether this shop may link more. */
export async function GET() {
  await connection();
  try {
    const store = await requireStore();
    const isOwner = !store.memberId && !store.impersonatedBy;
    const shops = isOwner ? await listShops(store) : [{ id: store.id, name: store.name, current: true }];
    return json({ ok: true, shops, canLink: isOwner && (await canLinkShops(store)), isOwner });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Links another shop, proven with that shop's own email/mobile and password. */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    assertShopOwner(store);
    if (!(await canLinkShops(store))) throw new HttpError(402, UPGRADE_MESSAGE);
    const body = await readJson(request);
    const identifier = textField(body.email, 160).trim();
    const password = typeof body.password === "string" ? body.password : "";
    if (!identifier || !password) throw new HttpError(400, "অন্য দোকানের ইমেইল/মোবাইল নম্বর ও পাসওয়ার্ড দিন।");
    const other = await loginStore(identifier, password);
    await linkShop(store, other);
    return json({ ok: true, shops: await listShops(store) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Takes a shop off the list; both keep working with their own logins. */
export async function DELETE(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    assertShopOwner(store);
    const id = new URL(request.url).searchParams.get("id") ?? "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(400, "দোকান বাছুন।");
    await unlinkShop(store, id);
    return json({ ok: true, shops: await listShops(store) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
