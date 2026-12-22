import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { toErrorResponse } from "@/lib/http";

const STATUS_BN: Record<string, string> = {
  incomplete: "অসম্পূর্ণ",
  recovered: "রিকভার",
  ordered: "অর্ডার",
  blocked: "ব্লক",
  closed: "বন্ধ",
};
const CALL_BN: Record<string, string> = {
  pending: "কল বাকি",
  no_answer: "ধরেনি",
  callback: "পরে কল",
  confirmed: "কনফার্ম",
  fake: "ফেক",
};

function cell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  // Stop spreadsheet apps from running a cell as a formula (=, +, -, @).
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Orders as a CSV file that opens in Excel and Google Sheets (UTF-8 with BOM so Bangla shows).
 * ?days=7|30|90|365 (default 30). At most 5,000 rows.
 */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const asked = Number(new URL(request.url).searchParams.get("days") ?? 30);
    const days = [7, 30, 90, 365].includes(asked) ? asked : 30;
    const rows = (await getSql().query(
      `SELECT created_at, customer_name, phone_normalized, phone_raw, address, district, product_summary, cart_value,
         status, call_status, call_note, source, risk_level, advance_trx_id, courier_provider, courier_consignment_id,
         courier_status, courier_cod, courier_charge, courier_collected, external_order_id
       FROM leads
       WHERE store_id = $1 AND source IS DISTINCT FROM 'test' AND created_at >= now() - ($2::int * interval '1 day')
       ORDER BY created_at DESC
       LIMIT 5000`,
      [store.id, days],
    )) as Record<string, unknown>[];
    const header = [
      "তারিখ",
      "নাম",
      "ফোন",
      "ঠিকানা",
      "জেলা",
      "পণ্য",
      "টাকা",
      "অবস্থা",
      "কল",
      "নোট",
      "কোথা থেকে",
      "ঝুঁকি",
      "অগ্রিম TrxID",
      "কুরিয়ার",
      "কনসাইনমেন্ট",
      "কুরিয়ার স্ট্যাটাস",
      "COD",
      "ডেলিভারি চার্জ",
      "আদায় হয়েছে",
      "সাইটের অর্ডার নং",
    ];
    const lines = [header.map(cell).join(",")];
    for (const r of rows) {
      const created = r.created_at ? new Date(String(r.created_at)) : null;
      const date = created
        ? created.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
        : "";
      lines.push(
        [
          date,
          r.customer_name,
          r.phone_normalized ?? r.phone_raw,
          r.address,
          r.district,
          r.product_summary,
          r.cart_value,
          STATUS_BN[String(r.status)] ?? r.status,
          CALL_BN[String(r.call_status)] ?? r.call_status,
          r.call_note,
          r.source,
          r.risk_level,
          r.advance_trx_id,
          r.courier_provider,
          r.courier_consignment_id,
          r.courier_status,
          r.courier_cod,
          r.courier_charge,
          r.courier_collected,
          r.external_order_id,
        ]
          .map(cell)
          .join(","),
      );
    }
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(`\uFEFF${lines.join("\r\n")}\r\n`, {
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
