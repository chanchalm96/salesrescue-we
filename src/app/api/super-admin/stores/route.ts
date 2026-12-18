import { connection } from "next/server";
import { adminActor, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { cleanWebsiteUrl, createStoreByAdmin, listAdminStores } from "@/lib/admin-stores";
import { listPlans } from "@/lib/billing";
import { HttpError, intField, json, optionalText, readJson, textField, toErrorResponse } from "@/lib/http";
import { normalizeBdPhone } from "@/lib/phone";
import { PLATFORMS } from "@/lib/stores";

export async function GET(request: Request) {
  await connection();
  try {
    await requireAdmin();
    const q = new URL(request.url).searchParams.get("q") ?? "";
    const [stores, plans] = await Promise.all([listAdminStores(q), listPlans(false)]);
    return json({ ok: true, stores, plans });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** The admin adds a shop: account, website, package and any free months in one step. */
export async function POST(request: Request) {
  await connection();
  try {
    const admin = await requireAdmin();
    const body = await readJson(request);
    const storeName = textField(body.storeName, 80);
    const ownerName = textField(body.ownerName, 80);
    const email = textField(body.email, 160).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const phoneRaw = textField(body.phone, 30);
    const platformRaw = textField(body.platform, 40);
    if (storeName.length < 2) throw new HttpError(400, "দোকানের নাম দিন।");
    if (ownerName.length < 2) throw new HttpError(400, "মালিকের নাম দিন।");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "সঠিক ইমেইল দিন।");
    if (password.length < 8 || password.length > 200) throw new HttpError(400, "পাসওয়ার্ড অন্তত ৮ অক্ষরের দিন।");
    const phone = phoneRaw ? normalizeBdPhone(phoneRaw) : null;
    if (phoneRaw && !phone?.ok) throw new HttpError(400, "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।");
    const store = await createStoreByAdmin({
      storeName,
      ownerName,
      email,
      password,
      phone: phone?.ok ? phone.phone : null,
      platform: PLATFORMS.includes(platformRaw as (typeof PLATFORMS)[number]) ? platformRaw : "custom",
      websiteUrl: cleanWebsiteUrl(optionalText(body.websiteUrl, 300)),
      planId: optionalText(body.planId, 40),
      freeMonths: intField(body.freeMonths, 0, 0, 24),
    });
    await audit({
      actor: adminActor(admin),
      action: "store.create",
      storeId: store.id,
      targetType: "store",
      targetId: store.id,
      details: { storeName, email, planId: optionalText(body.planId, 40), freeMonths: intField(body.freeMonths, 0, 0, 24) },
      request,
    });
    return json({ ok: true, id: store.id });
  } catch (error) {
    return toErrorResponse(error);
  }
}
