import { after, connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { fcmConfigured, removeAppToken, saveAppToken, sendUpdateNotices } from "@/lib/fcm";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";
import { pushToStore } from "@/lib/push";

function readToken(body: Record<string, unknown>): string {
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (token.length < 20 || token.length > 4096) throw new HttpError(400, "নোটিফিকেশন চালু করা যায়নি। আবার চেষ্টা করুন।");
  return token;
}

/** The app registers its Firebase token after login; `test: true` also sends a sample. */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    const token = readToken(body);
    const version = typeof body.version === "string" && /^\d{1,3}(\.\d{1,4}){1,3}$/.test(body.version) ? body.version : null;
    await saveAppToken(store.id, token, body.platform === "ios" ? "ios" : "android", version);
    // An app just started somewhere: a good moment to tell older phones about a new version.
    after(() => sendUpdateNotices().catch((error) => console.error("update notices", error)));
    if (body.test === true) {
      await pushToStore(store.id, {
        title: "নোটিফিকেশন চালু হয়েছে ✓",
        body: "নতুন অর্ডার এলে এখানে এভাবে জানাব।",
        url: "/dashboard?tab=leads&source=push",
        tag: "salesrescue-test",
      });
    }
    return json({ ok: true, configured: fcmConfigured() });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** On logout, so a shared phone stops getting this shop's orders. */
export async function DELETE(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    await removeAppToken(store.id, readToken(body));
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
