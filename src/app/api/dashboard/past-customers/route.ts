import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { normalizeBdPhone } from "@/lib/phone";
import {
  addPastCustomers,
  clearPastCustomers,
  countPastCustomers,
  listPastCustomers,
  recentPastCustomers,
  removePastCustomer,
} from "@/lib/past-customers";

/**
 * Without parameters: the count and the newest few.
 * With ?list=1 (optional &q= search and &offset=): one page of the full list.
 */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const params = new URL(request.url).searchParams;
    if (params.get("list") === "1") {
      const query = textField(params.get("q"), 60);
      const offset = Number.parseInt(params.get("offset") ?? "0", 10);
      const [total, page] = await Promise.all([
        countPastCustomers(store.id),
        listPastCustomers(store.id, { query, offset: Number.isFinite(offset) ? offset : 0 }),
      ]);
      return json({ ok: true, total, ...page });
    }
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

/** With ?phone=: removes that one customer. Without it: clears the whole list. */
export async function DELETE(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const rawPhone = new URL(request.url).searchParams.get("phone");
    if (rawPhone !== null) {
      const phone = normalizeBdPhone(textField(rawPhone, 30));
      if (!phone.ok) throw new HttpError(400, "সঠিক মোবাইল নম্বর দিন।");
      await removePastCustomer(store.id, phone.phone);
      return json({ ok: true, total: await countPastCustomers(store.id) });
    }
    await clearPastCustomers(store.id);
    return json({ ok: true, total: 0 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
