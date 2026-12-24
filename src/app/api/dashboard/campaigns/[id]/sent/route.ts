import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { markManualSend } from "@/lib/campaigns";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { normalizeBdPhone } from "@/lib/phone";

/** One tap on "send" in a WhatsApp/Messenger campaign. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const store = await requireOwner();
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "ক্যাম্পেইন পাওয়া যায়নি।");
    const body = await readJson(request);
    const phone = normalizeBdPhone(textField(body.phone, 40));
    if (!phone.ok) throw new HttpError(400, "নম্বর সঠিক নয়।");
    return json({ ok: true, ...(await markManualSend(store, id, phone.phone)) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
