import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import {
  connectNumber,
  DEFAULT_WA_REPLY,
  listNumbers,
  NumberTakenError,
  removeNumber,
  setNumberActive,
  updateNumberSettings,
  whatsappSignupConfig,
} from "@/lib/whatsapp";

export async function GET() {
  await connection();
  try {
    const store = await requireOwner();
    return json({ ok: true, signup: whatsappSignupConfig(), numbers: await listNumbers(store.id), defaultReply: DEFAULT_WA_REPLY });
  } catch (error) {
    return toErrorResponse(error);
  }
}

const TAKEN = "এই WhatsApp নম্বর অন্য একটা দোকানে চালু আছে। সেখান থেকে বন্ধ করে আবার চেষ্টা করুন।";

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    const action = textField(body.action, 20);
    const phoneNumberId = textField(body.phoneNumberId, 40);

    if (action === "connect") {
      if (!whatsappSignupConfig()) throw new HttpError(503, "WhatsApp সংযোগ এখনো চালু হয়নি।");
      const code = textField(body.code, 2000);
      const wabaId = textField(body.wabaId, 40);
      if (!code || !/^\d+$/.test(wabaId) || !/^\d+$/.test(phoneNumberId)) throw new HttpError(400, "WhatsApp থেকে পুরো তথ্য আসেনি। আবার চেষ্টা করুন।");
      try {
        await connectNumber(store.id, code, wabaId, phoneNumberId);
      } catch (error) {
        if (error instanceof NumberTakenError) throw new HttpError(409, TAKEN);
        throw new HttpError(502, "WhatsApp নম্বরটি যুক্ত করা গেল না। একটু পরে আবার চেষ্টা করুন।");
      }
      return json({ ok: true, numbers: await listNumbers(store.id) });
    }

    const numbers = await listNumbers(store.id);
    if (!numbers.some((n) => n.phoneNumberId === phoneNumberId)) throw new HttpError(404, "নম্বরটি পাওয়া যায়নি। আবার যুক্ত করুন।");
    if (action === "activate" || action === "deactivate") {
      try {
        await setNumberActive(store.id, phoneNumberId, action === "activate");
      } catch (error) {
        if (error instanceof NumberTakenError) throw new HttpError(409, TAKEN);
        throw error;
      }
    } else if (action === "remove") {
      await removeNumber(store.id, phoneNumberId);
    } else if (action === "settings") {
      const text = textField(body.autoReplyText, 1000);
      await updateNumberSettings(store.id, phoneNumberId, body.autoReply !== false, text || null);
    } else {
      throw new HttpError(400, "অনুরোধটি বোঝা যায়নি।");
    }
    return json({ ok: true, numbers: await listNumbers(store.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
