import { connection } from "next/server";
import { getSql } from "@/lib/db";
import { ordersCsv } from "@/lib/orders-csv";

/** The shop's live orders sheet for Google Sheets =IMPORTDATA(). Last 90 days. */
export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await context.params;
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(token)) return new Response("Not found", { status: 404 });
  const rows = (await getSql().query(`SELECT id FROM stores WHERE sheet_token = $1`, [token])) as { id: string }[];
  if (!rows.length) return new Response("Not found", { status: 404 });
  const csv = await ordersCsv(rows[0].id, 90);
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
