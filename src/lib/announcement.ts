import "server-only";

import { getSql } from "@/lib/db";

export type Announcement = {
  active: boolean;
  tone: "info" | "warning";
  textBn: string;
  textEn: string;
  /** Changes on every save, so a shop that closed an old notice still sees a new one. */
  version: string;
};

const KEY = "announcement";
const EMPTY: Announcement = { active: false, tone: "info", textBn: "", textEn: "", version: "" };

export async function getAnnouncement(): Promise<Announcement> {
  const sql = getSql();
  const rows = await sql.query(`SELECT value FROM platform_settings WHERE key = $1`, [KEY]);
  const raw = Array.isArray(rows) && rows[0] ? String((rows[0] as Record<string, unknown>).value ?? "") : "";
  if (!raw) return EMPTY;
  try {
    const parsed = JSON.parse(raw) as Partial<Announcement>;
    return {
      active: parsed.active === true,
      tone: parsed.tone === "warning" ? "warning" : "info",
      textBn: typeof parsed.textBn === "string" ? parsed.textBn : "",
      textEn: typeof parsed.textEn === "string" ? parsed.textEn : "",
      version: typeof parsed.version === "string" ? parsed.version : "",
    };
  } catch {
    return EMPTY;
  }
}

export async function saveAnnouncement(input: Omit<Announcement, "version">): Promise<Announcement> {
  const next: Announcement = { ...input, version: Date.now().toString(36) };
  const sql = getSql();
  await sql.query(
    `INSERT INTO platform_settings (key, value, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [KEY, JSON.stringify(next)],
  );
  return next;
}

/** What a shop sees: nothing when the notice is off or empty. */
export async function shopAnnouncement(): Promise<Announcement | null> {
  const value = await getAnnouncement();
  return value.active && value.textBn.trim() ? value : null;
}
