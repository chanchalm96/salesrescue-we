import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { checkDomain, getDomain, removeDomain, saveDomain } from "@/lib/landing/domains";

export async function GET() {
  await connection();
  try {
    const store = await requireOwner();
    return json({ ok: true, domain: await getDomain(store.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Body: { domain?, pageId? } — saves the domain and which page its home shows. */
export async function PUT(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    return json({ ok: true, domain: await saveDomain(store.id, (await readJson(request)) as never) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Checks the DNS and connects the domain when it points to us. */
export async function POST() {
  await connection();
  try {
    const store = await requireOwner();
    return json({ ok: true, domain: await checkDomain(store) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE() {
  await connection();
  try {
    const store = await requireOwner();
    await removeDomain(store.id);
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
