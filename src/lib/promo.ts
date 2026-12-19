import "server-only";

import { asNumber, asText, getSql, isUniqueViolation } from "@/lib/db";
import { HttpError } from "@/lib/http";

export type PromoCode = {
  id: string;
  code: string;
  percentOff: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
  note: string | null;
  createdAt: string;
};

export const INVALID_PROMO = "প্রোমো কোডটি সঠিক নয় বা মেয়াদ শেষ।";

export function cleanPromoCode(value: unknown): string {
  return typeof value === "string" ? value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 30) : "";
}

function mapPromo(row: Record<string, unknown>): PromoCode {
  return {
    id: String(row.id),
    code: String(row.code),
    percentOff: asNumber(row.percent_off, 0),
    maxUses: row.max_uses === null || row.max_uses === undefined ? null : asNumber(row.max_uses, 0),
    usedCount: asNumber(row.used_count, 0),
    expiresAt: row.expires_at ? new Date(String(row.expires_at)).toISOString() : null,
    isActive: row.is_active !== false,
    note: asText(row.note),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function listPromoCodes(): Promise<PromoCode[]> {
  const sql = getSql();
  const rows = await sql.query(`SELECT * FROM promo_codes ORDER BY created_at DESC LIMIT 200`);
  return (Array.isArray(rows) ? rows : []).map((row) => mapPromo(row as Record<string, unknown>));
}

export async function createPromoCode(input: {
  code: string;
  percentOff: number;
  maxUses: number | null;
  expiresAt: string | null;
  note: string | null;
}): Promise<PromoCode> {
  if (input.code.length < 3) throw new HttpError(400, "কোড অন্তত ৩ অক্ষরের দিন।");
  if (!Number.isInteger(input.percentOff) || input.percentOff < 1 || input.percentOff > 100) {
    throw new HttpError(400, "ছাড় ১ থেকে ১০০%-এর মধ্যে দিন।");
  }
  const sql = getSql();
  try {
    const rows = await sql.query(
      `INSERT INTO promo_codes (code, percent_off, max_uses, expires_at, note)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [input.code, input.percentOff, input.maxUses, input.expiresAt, input.note],
    );
    return mapPromo((rows as Record<string, unknown>[])[0] ?? {});
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, "এই কোড আগেই আছে।");
    throw error;
  }
}

export async function setPromoActive(id: string, active: boolean): Promise<PromoCode | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const sql = getSql();
  const rows = await sql.query(`UPDATE promo_codes SET is_active = $2 WHERE id = $1 RETURNING *`, [id, active]);
  const row = Array.isArray(rows) ? rows[0] : null;
  return row ? mapPromo(row as Record<string, unknown>) : null;
}

/** A code a shop can use right now, or an error the shop can read. */
export async function findUsablePromo(code: string): Promise<PromoCode> {
  if (!code) throw new HttpError(400, INVALID_PROMO);
  const sql = getSql();
  const rows = await sql.query(
    `SELECT * FROM promo_codes
     WHERE code = $1 AND is_active
       AND (expires_at IS NULL OR expires_at > now())
       AND (max_uses IS NULL OR used_count < max_uses)
     LIMIT 1`,
    [code],
  );
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) throw new HttpError(400, INVALID_PROMO);
  return mapPromo(row as Record<string, unknown>);
}

export async function countPromoUse(code: string): Promise<void> {
  const sql = getSql();
  await sql.query(`UPDATE promo_codes SET used_count = used_count + 1 WHERE code = $1`, [code]);
}

export function promoDiscount(gross: number, percentOff: number): number {
  return Math.min(gross, Math.round((gross * percentOff) / 100));
}
