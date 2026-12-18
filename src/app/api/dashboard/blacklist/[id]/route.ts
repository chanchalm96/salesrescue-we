import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { HttpError, json, toErrorResponse } from "@/lib/http";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const store = await requireStore();
    const { id } = await context.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "নম্বরটি পাওয়া যায়নি।");
    const sql = getSql();
    const rows = await sql.query(`DELETE FROM blacklist WHERE store_id = $1 AND id = $2 RETURNING id`, [store.id, id]);
    if (!Array.isArray(rows) || rows.length === 0) throw new HttpError(404, "নম্বরটি পাওয়া যায়নি।");
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
