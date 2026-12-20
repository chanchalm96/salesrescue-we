import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";
import { addPastCustomers, clearPastCustomers, countPastCustomers, recentPastCustomers } from "@/lib/past-customers";

export async function GET() {
  await connection();
  try {
    const store = await requireStore();
    const [total, recent] = await Promise.all([countPastCustomers(store.id), recentPastCustomers(store.id)]);
    return json({ ok: true, total, recent });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Body: { text } — pasted lines or the contents of a CSV file. */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    const text = typeof body.text === "string" ? body.text : "";
    if (!text.trim()) throw new HttpError(400, "কাস্টমারের তালিকা দিন।");
    if (text.length > 600_000) throw new HttpError(400, "একবারে সর্বোচ্চ ৫০০০ জন যোগ করা যায়। তালিকা ভাগ করে কয়েকবারে দিন।");
    const result = await addPastCustomers(store.id, text);
    return json({ ok: true, ...result });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE() {
  await connection();
  try {
    const store = await requireStore();
    await clearPastCustomers(store.id);
    return json({ ok: true, total: 0 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
