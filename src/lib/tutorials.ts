import "server-only";

import { getSql, isUniqueViolation } from "@/lib/db";
import { HttpError } from "@/lib/http";

/** A how-to video on YouTube, shown in the shop panel and the app. */
export type Tutorial = { id: string; youtubeId: string; titleBn: string; titleEn: string; sort: number; active: boolean };

export const YOUTUBE_CHANNEL = "https://www.youtube.com/@SalesRescue";

function map(row: Record<string, unknown>): Tutorial {
  return {
    id: String(row.id),
    youtubeId: String(row.youtube_id),
    titleBn: String(row.title_bn ?? ""),
    titleEn: String(row.title_en ?? ""),
    sort: Number(row.sort ?? 0),
    active: Boolean(row.active),
  };
}

/** "https://youtu.be/ID", "watch?v=ID", "/shorts/ID", "/embed/ID" or the bare ID -> the 11-character ID. */
export function youtubeId(input: string): string | null {
  const text = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(text)) return text;
  const match = text.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

export async function listTutorials(onlyActive: boolean): Promise<Tutorial[]> {
  const rows = (await getSql().query(
    `SELECT * FROM tutorials ${onlyActive ? "WHERE active" : ""} ORDER BY sort, created_at`,
  )) as Record<string, unknown>[];
  return rows.map(map);
}

/** YouTube's own title for a video, used when the admin leaves the title empty. */
async function youtubeTitle(id: string): Promise<string> {
  try {
    const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, {
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!response.ok) return "";
    const data = (await response.json()) as { title?: unknown };
    return typeof data.title === "string" ? data.title.replace(/\s*\|\s*SalesRescue.*$/i, "").trim().slice(0, 200) : "";
  } catch {
    return "";
  }
}

export async function addTutorial(input: { link: string; titleBn: string; titleEn: string }): Promise<Tutorial> {
  const id = youtubeId(input.link);
  if (!id) throw new HttpError(400, "ইউটিউব ভিডিওর লিংক ঠিক নেই।");
  const titleBn = input.titleBn.trim() || (await youtubeTitle(id));
  if (!titleBn) throw new HttpError(400, "ভিডিওর বাংলা নাম দিন।");
  const sql = getSql();
  try {
    const rows = (await sql.query(
      `INSERT INTO tutorials (youtube_id, title_bn, title_en, sort)
       VALUES ($1, $2, $3, COALESCE((SELECT max(sort) FROM tutorials), 0) + 10) RETURNING *`,
      [id, titleBn.slice(0, 200), input.titleEn.trim().slice(0, 200)],
    )) as Record<string, unknown>[];
    return map(rows[0]);
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, "এই ভিডিওটা আগেই যোগ করা আছে।");
    throw error;
  }
}

export async function updateTutorial(id: string, input: { titleBn?: string; titleEn?: string; active?: boolean; move?: "up" | "down" }): Promise<void> {
  const sql = getSql();
  if (input.move) {
    const all = await listTutorials(false);
    const at = all.findIndex((t) => t.id === id);
    const to = input.move === "up" ? at - 1 : at + 1;
    if (at < 0 || to < 0 || to >= all.length) return;
    // Renumber so swapping always works, even when two rows share a sort value.
    const order = all.map((t) => t.id);
    [order[at], order[to]] = [order[to], order[at]];
    for (const [index, rowId] of order.entries()) await sql.query(`UPDATE tutorials SET sort = $2 WHERE id = $1`, [rowId, (index + 1) * 10]);
    return;
  }
  if (input.titleBn !== undefined && !input.titleBn.trim()) throw new HttpError(400, "ভিডিওর বাংলা নাম দিন।");
  await sql.query(
    `UPDATE tutorials SET title_bn = COALESCE($2, title_bn), title_en = COALESCE($3, title_en), active = COALESCE($4, active) WHERE id = $1`,
    [id, input.titleBn?.trim().slice(0, 200) ?? null, input.titleEn?.trim().slice(0, 200) ?? null, input.active ?? null],
  );
}

export async function removeTutorial(id: string): Promise<void> {
  await getSql().query(`DELETE FROM tutorials WHERE id = $1`, [id]);
}
