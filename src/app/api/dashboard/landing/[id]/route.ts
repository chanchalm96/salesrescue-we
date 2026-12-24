import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { copyPage, deletePage, getPage, updatePage } from "@/lib/landing/pages";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Ctx) {
  await connection();
  try {
    const store = await requireOwner();
    const { id } = await context.params;
    return json({ ok: true, page: await getPage(store.id, id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Body: any of { content, design, designB, slug, published } */
export async function PATCH(request: Request, context: Ctx) {
  await connection();
  try {
    const store = await requireOwner();
    const { id } = await context.params;
    const body = await readJson(request);
    return json({ ok: true, page: await updatePage(store.id, id, body) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Makes a copy of the page (for a new product with the same layout). */
export async function POST(_request: Request, context: Ctx) {
  await connection();
  try {
    const store = await requireOwner();
    const { id } = await context.params;
    return json({ ok: true, page: await copyPage(store, id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(_request: Request, context: Ctx) {
  await connection();
  try {
    const store = await requireOwner();
    const { id } = await context.params;
    await deletePage(store.id, id);
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
