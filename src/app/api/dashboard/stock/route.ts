import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { createProduct, deleteProduct, listStock, updateProduct } from "@/lib/stock";

/** The shop's products with stock added, sold (from booked parcels), returned and left. Owner only. */
export async function GET() {
  await connection();
  try {
    const store = await requireOwner();
    const items = await listStock(store.id);
    return json({ ok: true, items, lowCount: items.filter((item) => item.low).length });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    await createProduct(store.id, { name: body.name, aliases: body.aliases, stock: body.stock, lowAlert: body.lowAlert });
    return json({ ok: true, items: await listStock(store.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** `{ id, name?, aliases?, lowAlert? }` edits; `{ id, add, note? }` adds (or with a minus number, removes) stock. */
export async function PATCH(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    const id = textField(body.id, 60);
    if (!id) throw new HttpError(400, "পণ্যটা পাওয়া যায়নি।");
    await updateProduct(store.id, id, { name: body.name, aliases: body.aliases, lowAlert: body.lowAlert, add: body.add, note: body.note });
    return json({ ok: true, items: await listStock(store.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const id = new URL(request.url).searchParams.get("id") ?? "";
    if (!id) throw new HttpError(400, "পণ্যটা পাওয়া যায়নি।");
    await deleteProduct(store.id, id);
    return json({ ok: true, items: await listStock(store.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
