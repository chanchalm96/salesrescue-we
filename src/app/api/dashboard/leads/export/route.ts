import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { toErrorResponse } from "@/lib/http";
import { ordersCsv } from "@/lib/orders-csv";

/**
 * Orders as a CSV file that opens in Excel and Google Sheets (UTF-8 with BOM so Bangla shows).
 * ?days=7|30|90|365 (default 30). At most 5,000 rows.
 */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const asked = Number(new URL(request.url).searchParams.get("days") ?? 30);
    const days = [7, 30, 90, 365].includes(asked) ? asked : 30;
    const csv = await ordersCsv(store.id, days);
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(`\uFEFF${csv}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="salesrescue-orders-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
