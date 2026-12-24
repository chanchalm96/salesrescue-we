import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { hasFeature, storePlanLimits, UPGRADE_MESSAGE } from "@/lib/billing";
import { HttpError, isCronRequest, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { findStoreById, findStoreBySlug, listTelegramStores, type StoreRecord } from "@/lib/stores";
import { sendStoreWeeklyReport } from "@/lib/telegram";

export async function POST(request: Request) {
  await connection();
  try {
    const cron = isCronRequest(request);
    const body = await readJson(request);
    let stores: StoreRecord[] = [];
    if (cron) {
      const slug = textField(body.slug, 80);
      const storeId = textField(body.storeId, 80);
      if (slug) {
        const store = await findStoreBySlug(slug);
        if (!store) throw new HttpError(404, "স্টোর পাওয়া যায়নি।");
        stores = [store];
      } else if (storeId) {
        const store = await findStoreById(storeId);
        if (!store) throw new HttpError(404, "স্টোর পাওয়া যায়নি।");
        stores = [store];
      } else {
        stores = await listTelegramStores();
      }
    } else {
      const store = await requireOwner();
      if (!hasFeature(await storePlanLimits(store), "telegram_reports")) throw new HttpError(402, UPGRADE_MESSAGE);
      stores = [store];
    }
    if (stores.length === 0) {
      return json({ ok: true, reports: [], message: "কোনো স্টোরে টেলিগ্রাম সেট করা নেই।" });
    }
    const reports = [];
    for (const store of stores) {
      reports.push(await sendStoreWeeklyReport(store));
    }
    const failed = reports.filter((item) => !item.ok);
    if (stores.length === 1 && failed.length === 1) {
      return json({ ok: false, error: failed[0]?.error, reports }, 400);
    }
    return json({ ok: failed.length === 0, reports });
  } catch (error) {
    return toErrorResponse(error);
  }
}
