import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { hasFeature, storePlanLimits, UPGRADE_MESSAGE } from "@/lib/billing";
import { capiSettings, clearCapi, saveCapiSettings, sendTestPurchase } from "@/lib/fb-capi";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";

async function allowed(store: Awaited<ReturnType<typeof requireOwner>>): Promise<boolean> {
  return hasFeature(await storePlanLimits(store), "fb_capi");
}

export async function GET() {
  await connection();
  try {
    const store = await requireOwner();
    return json({ ...(await capiSettings(store.id)), allowed: await allowed(store) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    if (!(await allowed(store))) throw new HttpError(402, UPGRADE_MESSAGE);
    const body = await readJson(request);
    if (body.test === true) {
      const result = await sendTestPurchase(store.id);
      if (!result.ok) throw new HttpError(400, `Facebook ইভেন্ট নেয়নি: ${result.error ?? ""}`.trim());
      return json({ ok: true, ...(await capiSettings(store.id)) });
    }
    const pixelId = textField(body.pixelId, 30).replace(/\D/g, "");
    if (!/^\d{8,20}$/.test(pixelId)) throw new HttpError(400, "সঠিক পিক্সেল আইডি দিন (শুধু সংখ্যা)।");
    const token = textField(body.token, 600).trim();
    if (token && !/^[A-Za-z0-9_-]{30,600}$/.test(token)) throw new HttpError(400, "টোকেনটা ঠিক মনে হচ্ছে না। Events Manager থেকে পুরোটা কপি করুন।");
    const current = await capiSettings(store.id);
    if (!token && !current.hasToken) throw new HttpError(400, "Conversions API টোকেন দিন।");
    const testCode = textField(body.testCode, 40).replace(/[^A-Za-z0-9]/g, "");
    await saveCapiSettings(store.id, { pixelId, token: token || undefined, testCode });
    return json({ ok: true, ...(await capiSettings(store.id)) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE() {
  await connection();
  try {
    const store = await requireOwner();
    await clearCapi(store.id);
    return json({ ok: true, ...(await capiSettings(store.id)) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
