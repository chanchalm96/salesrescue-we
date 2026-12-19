import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";
import { hasSubscription, pushToStore, readSubscription, removeSubscription, saveSubscription, vapidPublicKey } from "@/lib/push";

/** The public key a browser needs to subscribe, and whether this device already is. */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const endpoint = new URL(request.url).searchParams.get("endpoint");
    return json({
      ok: true,
      publicKey: await vapidPublicKey(),
      subscribed: endpoint ? await hasSubscription(store.id, endpoint) : false,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Turn notifications on for this device; `test: true` also sends a sample. */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    const sub = readSubscription(body);
    if (!sub) throw new HttpError(400, "নোটিফিকেশন চালু করা যায়নি। আবার চেষ্টা করুন।");
    await saveSubscription(store.id, sub, request.headers.get("user-agent") ?? "");
    if (body.test === true) {
      await pushToStore(store.id, {
        title: "নোটিফিকেশন চালু হয়েছে ✓",
        body: "নতুন অর্ডার এলে এখানে এভাবে জানাব।",
        url: "/dashboard?tab=leads&source=push",
        tag: "salesrescue-test",
      });
    }
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
    if (endpoint) await removeSubscription(store.id, endpoint);
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
