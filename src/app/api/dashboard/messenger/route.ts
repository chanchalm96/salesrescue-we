import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import {
  activatePage,
  deactivatePage,
  DEFAULT_AUTO_REPLY,
  listPages,
  messengerConfigured,
  PageTakenError,
  updatePageSettings,
} from "@/lib/messenger";

export async function GET() {
  await connection();
  try {
    const store = await requireOwner();
    return json({
      ok: true,
      configured: messengerConfigured(),
      pages: await listPages(store.id),
      defaultReply: DEFAULT_AUTO_REPLY,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    const action = textField(body.action, 20);
    const pageId = textField(body.pageId, 40);
    const pages = await listPages(store.id);
    if (!pages.some((page) => page.pageId === pageId)) throw new HttpError(404, "পেজটি পাওয়া যায়নি। আবার Facebook দিয়ে যুক্ত করুন।");

    if (action === "activate") {
      try {
        await activatePage(store.id, pageId);
      } catch (error) {
        if (error instanceof PageTakenError) throw new HttpError(409, "এই পেজ অন্য একটা দোকানে চালু আছে। সেখান থেকে বন্ধ করে আবার চেষ্টা করুন।");
        throw new HttpError(502, "Facebook পেজটি চালু করতে দেয়নি। আবার Facebook দিয়ে যুক্ত করে দেখুন।");
      }
    } else if (action === "deactivate" || action === "remove") {
      await deactivatePage(store.id, pageId, action === "remove");
    } else if (action === "settings") {
      const text = textField(body.autoReplyText, 640);
      await updatePageSettings(store.id, pageId, body.autoReply !== false, text || null);
    } else {
      throw new HttpError(400, "অনুরোধটি বোঝা যায়নি।");
    }
    return json({ ok: true, pages: await listPages(store.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
