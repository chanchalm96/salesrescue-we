import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { asText, getSql, isUniqueViolation } from "@/lib/db";
import { HttpError, json, optionalText, readJson, toErrorResponse } from "@/lib/http";
import { normalizeBdPhone } from "@/lib/phone";

export async function GET() {
  await connection();
  try {
    const store = await requireStore();
    const sql = getSql();
    const rows = await sql.query(
      `SELECT id, phone_normalized, reason, created_at
       FROM blacklist WHERE store_id = $1 ORDER BY created_at DESC LIMIT 200`,
      [store.id],
    );
    const entries = (Array.isArray(rows) ? rows : []).map((row) => {
      const record = row as Record<string, unknown>;
      return {
        id: String(record.id),
        phoneNormalized: String(record.phone_normalized ?? ""),
        reason: asText(record.reason),
        createdAt: String(record.created_at ?? ""),
      };
    });
    return json({ ok: true, entries });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    const phoneRaw = typeof body.phone === "string" ? body.phone : "";
    const phone = normalizeBdPhone(phoneRaw);
    if (!phone.ok) throw new HttpError(400, "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।");
    const sql = getSql();
    try {
      const rows = await sql.query(
        `INSERT INTO blacklist (store_id, phone_normalized, reason)
         VALUES ($1, $2, $3)
         RETURNING id, phone_normalized, reason, created_at`,
        [store.id, phone.phone, optionalText(body.reason, 200)],
      );
      const record = (Array.isArray(rows) ? rows[0] : null) as Record<string, unknown> | null;
      return json({
        ok: true,
        entry: {
          id: String(record?.id ?? ""),
          phoneNormalized: phone.phone,
          reason: asText(record?.reason),
          createdAt: String(record?.created_at ?? ""),
        },
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new HttpError(409, "এই নম্বর আগেই ব্ল্যাকলিস্টে আছে।");
      throw error;
    }
  } catch (error) {
    return toErrorResponse(error);
  }
}
