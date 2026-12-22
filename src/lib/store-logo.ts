import "server-only";

import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
/** The app sends a small square picture (about 256 px), so this is plenty. */
const MAX_BYTES = 150_000;

/** Saves a logo sent as a data URL ("data:image/jpeg;base64,..."). */
export async function saveStoreLogo(storeId: string, dataUrl: string): Promise<string> {
  const match = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match || !ALLOWED.has(match[1])) throw new HttpError(400, "ছবিটা JPG বা PNG হতে হবে।");
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length === 0) throw new HttpError(400, "ছবিটা খালি।");
  if (bytes.length > MAX_BYTES) throw new HttpError(400, "ছবিটা অনেক বড়। ছোট ছবি দিন।");
  const sql = getSql();
  await sql.query(
    `INSERT INTO store_logos (store_id, mime, data_base64, updated_at) VALUES ($1, $2, $3, now())
     ON CONFLICT (store_id) DO UPDATE SET mime = EXCLUDED.mime, data_base64 = EXCLUDED.data_base64, updated_at = now()`,
    [storeId, match[1], bytes.toString("base64")],
  );
  const rows = await sql.query(`UPDATE stores SET logo_updated_at = now() WHERE id = $1 RETURNING logo_updated_at`, [storeId]);
  return new Date(String((rows[0] as Record<string, unknown>).logo_updated_at)).toISOString();
}

export async function removeStoreLogo(storeId: string): Promise<void> {
  const sql = getSql();
  await sql.query(`DELETE FROM store_logos WHERE store_id = $1`, [storeId]);
  await sql.query(`UPDATE stores SET logo_updated_at = NULL WHERE id = $1`, [storeId]);
}

export async function readStoreLogo(storeId: string): Promise<{ mime: string; bytes: Buffer } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(storeId)) return null;
  const rows = await getSql().query(`SELECT mime, data_base64 FROM store_logos WHERE store_id = $1`, [storeId]);
  const row = rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  return { mime: String(row.mime), bytes: Buffer.from(String(row.data_base64), "base64") };
}
