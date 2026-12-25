import { randomBytes } from "node:crypto";
import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { json, toErrorResponse } from "@/lib/http";

const linkOf = (token: string | null) => (token ? `https://salesrescue.com/api/public/sheet/${token}` : null);

export async function GET() {
  await connection();
  try {
    const store = await requireOwner();
    const rows = (await getSql().query(`SELECT sheet_token FROM stores WHERE id = $1`, [store.id])) as { sheet_token: string | null }[];
    return json({ ok: true, link: linkOf(rows[0]?.sheet_token ?? null) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Turn the link on, or make a new one (the old one stops working). */
export async function POST() {
  await connection();
  try {
    const store = await requireOwner();
    const token = randomBytes(24).toString("base64url");
    await getSql().query(`UPDATE stores SET sheet_token = $2 WHERE id = $1`, [store.id, token]);
    return json({ ok: true, link: linkOf(token) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE() {
  await connection();
  try {
    const store = await requireOwner();
    await getSql().query(`UPDATE stores SET sheet_token = NULL WHERE id = $1`, [store.id]);
    return json({ ok: true, link: null });
  } catch (error) {
    return toErrorResponse(error);
  }
}
