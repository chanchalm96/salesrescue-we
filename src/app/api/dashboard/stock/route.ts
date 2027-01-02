import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { createProduct, deleteProduct, getDefaultUnit, listStock, setDefaultUnit, updateProduct } from "@/lib/stock";

async function payload(storeId: string) {
  const [items, defaultUnit] = await Promise.all([listStock(storeId), getDefaultUnit(storeId)]);
  return { ok: true, items, defaultUnit, lowCount: items.filter((item) => item.low).length };
}

/** The shop's products with stock added, sold (from booked parcels), returned and left. Owner only. */
export async function GET() {
  await connection();
  try {
    const store = await requireOwner();
    return json(await payload(store.id));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    await createProduct(store.id, { name: body.name, aliases: body.aliases, unit: body.unit, stock: body.stock, lowAlert: body.lowAlert, price: body.price, image: body.image });
    return json(await payload(store.id));
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** `{ defaultUnit }` sets the shop's unit; `{ id, name?, aliases?, unit?, lowAlert? }` edits; `{ id, add, note? }` adds (or with a minus number, removes) stock. */
export async function PATCH(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    if (body.defaultUnit !== undefined && !body.id) {
      await setDefaultUnit(store.id, body.defaultUnit);
      return json(await payload(store.id));
    }
    const id = textField(body.id, 60);
    if (!id) throw new HttpError(400, "পণ্যটা পাওয়া যায়নি।");
    await updateProduct(store.id, id, { name: body.name, aliases: body.aliases, unit: body.unit, lowAlert: body.lowAlert, add: body.add, note: body.note, price: body.price, image: body.image });
    return json(await payload(store.id));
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
    return json(await payload(store.id));
  } catch (error) {
    return toErrorResponse(error);
  }
}
