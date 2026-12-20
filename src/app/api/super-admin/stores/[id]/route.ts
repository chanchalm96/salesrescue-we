import { connection } from "next/server";
import { passwordChangedEmail, sendOwnerEmail } from "@/lib/account-emails";
import { adminActor, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { cleanWebsiteUrl, updateStoreByAdmin, type AdminStorePatch } from "@/lib/admin-stores";
import { isUniqueViolation } from "@/lib/db";
import { HttpError, boolField, intField, json, optionalText, readJson, textField, toErrorResponse } from "@/lib/http";
import { normalizeBdPhone } from "@/lib/phone";
import { findStoreById } from "@/lib/stores";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    if (!UUID.test(id)) throw new HttpError(404, "দোকান পাওয়া যায়নি।");
    const body = await readJson(request);
    const patch: AdminStorePatch = {};
    if ("name" in body) {
      const name = textField(body.name, 80);
      if (name.length < 2) throw new HttpError(400, "দোকানের নাম দিন।");
      patch.name = name;
    }
    if ("ownerName" in body) {
      const ownerName = textField(body.ownerName, 80);
      if (ownerName.length < 2) throw new HttpError(400, "মালিকের নাম দিন।");
      patch.ownerName = ownerName;
    }
    if ("email" in body) {
      const email = textField(body.email, 160).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "সঠিক ইমেইল দিন।");
      patch.email = email;
    }
    if ("phone" in body) {
      const raw = textField(body.phone, 30);
      const phone = raw ? normalizeBdPhone(raw) : null;
      if (raw && !phone?.ok) throw new HttpError(400, "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।");
      patch.phone = phone?.ok ? phone.phone : null;
    }
    if ("websiteUrl" in body) patch.websiteUrl = cleanWebsiteUrl(optionalText(body.websiteUrl, 300));
    if ("adminNote" in body) patch.adminNote = optionalText(body.adminNote, 1000);
    if ("planId" in body) patch.planId = optionalText(body.planId, 40);
    if ("paidUntil" in body) {
      const raw = optionalText(body.paidUntil, 40);
      if (raw && Number.isNaN(Date.parse(raw))) throw new HttpError(400, "মেয়াদের তারিখ সঠিক নয়।");
      patch.paidUntil = raw ? new Date(raw).toISOString() : null;
    }
    if ("extendMonths" in body) patch.extendMonths = intField(body.extendMonths, 0, 0, 24);
    if ("suspended" in body) patch.suspended = boolField(body.suspended, false);
    if ("password" in body && typeof body.password === "string" && body.password) {
      if (body.password.length < 8 || body.password.length > 200) throw new HttpError(400, "পাসওয়ার্ড অন্তত ৮ অক্ষরের দিন।");
      patch.password = body.password;
    }
    try {
      await updateStoreByAdmin(id, patch);
    } catch (error) {
      if (isUniqueViolation(error)) throw new HttpError(409, "এই ইমেইলে আরেকটা দোকান আছে।");
      throw error;
    }
    const { password, ...visible } = patch;
    if (password) {
      const changed = await findStoreById(id);
      if (changed) sendOwnerEmail(changed, passwordChangedEmail(changed, { how: "admin" }));
    }
    const action = patch.suspended === true ? "store.suspend" : patch.suspended === false ? "store.activate" : "store.update";
    await audit({
      actor: adminActor(admin),
      action,
      storeId: id,
      targetType: "store",
      targetId: id,
      details: { ...visible, passwordReset: password ? true : undefined },
      request,
    });
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
