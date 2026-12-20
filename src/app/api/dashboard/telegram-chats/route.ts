import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { findTelegramChats } from "@/lib/telegram";

/** "Find my chat id": lists the chats that recently messaged the shop's bot. */
export async function POST(request: Request) {
  await connection();
  try {
    await requireStore();
    const body = await readJson(request);
    const result = await findTelegramChats(textField(body.token, 200));
    if (!result.ok) throw new HttpError(400, result.error);
    return json({ ok: true, chats: result.chats, botName: result.botName });
  } catch (error) {
    return toErrorResponse(error);
  }
}
