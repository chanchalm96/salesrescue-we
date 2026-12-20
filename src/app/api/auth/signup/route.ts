import { connection } from "next/server";
import { cookies } from "next/headers";
import { createSession, registerStore, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { sendOwnerEmail, welcomeEmail } from "@/lib/account-emails";
import { startTrialIfEligible, TRIAL_DAYS } from "@/lib/billing";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { normalizeBdPhone } from "@/lib/phone";
import { PLATFORMS, sessionStore } from "@/lib/stores";

export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const storeName = textField(body.storeName ?? body.name, 80);
    const ownerName = textField(body.ownerName, 80);
    const email = textField(body.email, 160).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const phoneRaw = textField(body.phone, 30);
    const platformRaw = textField(body.platform, 40);
    if (storeName.length < 2) throw new HttpError(400, "স্টোর বা পেজের নাম দিন।");
    if (ownerName.length < 2) throw new HttpError(400, "আপনার নাম দিন।");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "সঠিক ইমেইল দিন।");
    if (password.length < 8 || password.length > 200) {
      throw new HttpError(400, "পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে।");
    }
    const phone = normalizeBdPhone(phoneRaw);
    if (!phone.ok) throw new HttpError(400, "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।");
    const platform = PLATFORMS.includes(platformRaw as (typeof PLATFORMS)[number]) ? platformRaw : "custom";
    const store = await registerStore({
      storeName,
      ownerName,
      email,
      password,
      phone: phone.phone,
      platform,
    });
    const trialStarted = await startTrialIfEligible(store);
    sendOwnerEmail(
      store,
      welcomeEmail(store, { started: trialStarted, until: trialStarted ? new Date(Date.now() + TRIAL_DAYS * 86_400_000).toISOString() : null }),
    );
    const token = await createSession(store.id);
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, sessionCookieOptions());
    return json({ ok: true, trialStarted, store: sessionStore(store) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
