import "server-only";

import { getSql, isUniqueViolation } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { normalizeBdPhone } from "@/lib/phone";
import { hashPassword, verifyPassword } from "@/lib/auth";

/**
 * Team members (moderators). The owner adds them with a name, phone and password; they log in
 * on the normal login page and see only orders and the risk check. Removing one keeps the row
 * (removed_at) so the work report stays right; their sessions are deleted at once.
 */

export const MAX_MEMBERS = 20;

export type TeamMember = {
  id: string;
  name: string;
  phone: string;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

function mapMember(row: Record<string, unknown>): TeamMember {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    phone: String(row.phone ?? ""),
    active: Boolean(row.active),
    lastLoginAt: row.last_login_at ? new Date(String(row.last_login_at)).toISOString() : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

function cleanName(value: unknown): string {
  const name = typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, 60) : "";
  if (!name) throw new HttpError(400, "নাম লিখুন।");
  return name;
}

function cleanPassword(value: unknown): string {
  const password = typeof value === "string" ? value : "";
  if (password.length < 6) throw new HttpError(400, "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।");
  if (password.length > 100) throw new HttpError(400, "পাসওয়ার্ড বেশি লম্বা।");
  return password;
}

function cleanPhone(value: unknown): string {
  const phone = normalizeBdPhone(typeof value === "string" ? value : "");
  if (!phone.ok) throw new HttpError(400, "সঠিক মোবাইল নম্বর দিন (০১ দিয়ে শুরু ১১ সংখ্যা)।");
  return phone.phone;
}

export async function listMembers(storeId: string): Promise<TeamMember[]> {
  const rows = await getSql().query(
    `SELECT id, name, phone, active, last_login_at, created_at FROM store_members
     WHERE store_id = $1 AND removed_at IS NULL ORDER BY created_at`,
    [storeId],
  );
  return (rows as Record<string, unknown>[]).map(mapMember);
}

export async function createMember(
  store: { id: string; phone: string | null },
  input: { name: unknown; phone: unknown; password: unknown },
): Promise<TeamMember> {
  const name = cleanName(input.name);
  const phone = cleanPhone(input.phone);
  const password = cleanPassword(input.password);
  const ownerPhone = store.phone ? normalizeBdPhone(store.phone) : null;
  if (ownerPhone?.ok && ownerPhone.phone === phone) {
    throw new HttpError(400, "এটা দোকানের মালিকের নম্বর। মডারেটরের নিজের নম্বর দিন।");
  }
  const sql = getSql();
  const existing = (await sql.query(
    `SELECT
       count(*) FILTER (WHERE removed_at IS NULL)::int AS total,
       count(*) FILTER (WHERE removed_at IS NULL AND phone = $2)::int AS same
     FROM store_members WHERE store_id = $1`,
    [store.id, phone],
  )) as { total: number; same: number }[];
  if ((existing[0]?.same ?? 0) > 0) throw new HttpError(409, "এই নম্বরে আগেই একজন মডারেটর আছেন।");
  if ((existing[0]?.total ?? 0) >= MAX_MEMBERS) throw new HttpError(400, "সর্বোচ্চ ২০ জন মডারেটর রাখা যায়।");
  try {
    const rows = await sql.query(
      `INSERT INTO store_members (store_id, name, phone, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, phone, active, last_login_at, created_at`,
      [store.id, name, phone, hashPassword(password)],
    );
    return mapMember(rows[0] as Record<string, unknown>);
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, "এই নম্বরে আগেই একজন মডারেটর আছেন।");
    throw error;
  }
}

/** Rename, switch on/off or set a new password. Switching off or a new password logs them out. */
export async function updateMember(
  storeId: string,
  id: string,
  input: { name?: unknown; active?: unknown; password?: unknown },
): Promise<TeamMember> {
  const sql = getSql();
  const name = input.name !== undefined ? cleanName(input.name) : null;
  const active = typeof input.active === "boolean" ? input.active : null;
  const passwordHash = input.password !== undefined && input.password !== "" ? hashPassword(cleanPassword(input.password)) : null;
  const rows = await sql.query(
    `UPDATE store_members SET
       name = COALESCE($3, name),
       active = COALESCE($4, active),
       password_hash = COALESCE($5, password_hash)
     WHERE store_id = $1 AND id = $2 AND removed_at IS NULL
     RETURNING id, name, phone, active, last_login_at, created_at`,
    [storeId, id, name, active, passwordHash],
  );
  const row = rows[0] as Record<string, unknown> | undefined;
  if (!row) throw new HttpError(404, "মডারেটর পাওয়া যায়নি।");
  if (active === false || passwordHash) await sql.query(`DELETE FROM sessions WHERE member_id = $1`, [id]);
  return mapMember(row);
}

/** Takes the member off the team: logged out, open orders given back to nobody. */
export async function removeMember(storeId: string, id: string): Promise<void> {
  const sql = getSql();
  const rows = await sql.query(
    `UPDATE store_members SET removed_at = now(), active = false
     WHERE store_id = $1 AND id = $2 AND removed_at IS NULL RETURNING id`,
    [storeId, id],
  );
  if (!rows.length) throw new HttpError(404, "মডারেটর পাওয়া যায়নি।");
  await sql.query(`DELETE FROM sessions WHERE member_id = $1`, [id]);
  await sql.query(
    `UPDATE leads SET assigned_member_id = NULL
     WHERE store_id = $1 AND assigned_member_id = $2 AND status IN ('incomplete', 'ordered') AND courier_consignment_id IS NULL`,
    [storeId, id],
  );
}

/** For login: an active member of a shop that is not suspended, whose password matches. */
export async function findMemberLogin(phone: string, password: string): Promise<{ id: string; storeId: string; name: string } | null> {
  const sql = getSql();
  const rows = (await sql.query(
    `SELECT m.id, m.store_id, m.name, m.password_hash FROM store_members m
     JOIN stores s ON s.id = m.store_id
     WHERE m.phone = $1 AND m.active AND m.removed_at IS NULL
       AND (s.plan_id IS NULL OR EXISTS (SELECT 1 FROM plans pf WHERE pf.id = s.plan_id AND 'team' = ANY(pf.features)))`,
    [phone],
  )) as { id: string; store_id: string; name: string; password_hash: string }[];
  for (const row of rows) {
    if (verifyPassword(password, row.password_hash)) {
      await sql.query(`UPDATE store_members SET last_login_at = now() WHERE id = $1`, [row.id]);
      return { id: row.id, storeId: row.store_id, name: row.name };
    }
  }
  return null;
}

export async function setTeamAutoAssign(storeId: string, on: boolean): Promise<void> {
  await getSql().query(`UPDATE stores SET team_auto_assign = $2 WHERE id = $1`, [storeId, on]);
}

/** Gives an order to a member (or to nobody with null). The member must be on this shop's team. */
export async function assignLead(storeId: string, leadId: string, memberId: string | null): Promise<void> {
  const sql = getSql();
  if (memberId) {
    const ok = await sql.query(
      `SELECT 1 FROM store_members WHERE store_id = $1 AND id = $2 AND active AND removed_at IS NULL`,
      [storeId, memberId],
    );
    if (!ok.length) throw new HttpError(400, "এই মডারেটর এখন টিমে নেই বা বন্ধ আছেন।");
  }
  const rows = await sql.query(
    `UPDATE leads SET assigned_member_id = $3, updated_at = now() WHERE store_id = $1 AND id = $2 RETURNING id`,
    [storeId, leadId, memberId],
  );
  if (!rows.length) throw new HttpError(404, "অর্ডার পাওয়া যায়নি।");
}

/**
 * When the shop has auto-sharing on, a new order goes to the active member who got the fewest
 * orders in the last 24 hours (ties: the one who got one longest ago). Never fails the order.
 */
export async function autoAssignLead(storeId: string, leadId: string): Promise<void> {
  try {
    await getSql().query(
      `UPDATE leads l SET assigned_member_id = pick.id
       FROM (
         SELECT m.id FROM store_members m
         JOIN stores s ON s.id = m.store_id AND s.team_auto_assign
           AND (s.plan_id IS NULL OR EXISTS (SELECT 1 FROM plans pf WHERE pf.id = s.plan_id AND 'team' = ANY(pf.features)))
         LEFT JOIN leads x ON x.assigned_member_id = m.id AND x.created_at > now() - interval '24 hours'
         WHERE m.store_id = $1 AND m.active AND m.removed_at IS NULL
         GROUP BY m.id
         ORDER BY count(x.id), max(x.created_at) NULLS FIRST, m.created_at
         LIMIT 1
       ) pick
       WHERE l.store_id = $1 AND l.id = $2 AND l.assigned_member_id IS NULL AND l.source IS DISTINCT FROM 'test'`,
      [storeId, leadId],
    );
  } catch (error) {
    console.error("auto assign failed", error);
  }
}

export type TeamReportRow = {
  memberId: string | null;
  name: string;
  assigned: number;
  called: number;
  confirmed: number;
  fake: number;
  booked: number;
  delivered: number;
  returned: number;
};

/**
 * Work per person in the last N days (Dhaka days). "Called" counts orders whose call result
 * they set last; the owner's own work is the row with memberId null.
 */
export async function teamReport(storeId: string, days: number): Promise<TeamReportRow[]> {
  const sql = getSql();
  const rows = (await sql.query(
    `WITH since AS (
       SELECT (date_trunc('day', now() AT TIME ZONE 'Asia/Dhaka') - (($2::int - 1) * interval '1 day')) AT TIME ZONE 'Asia/Dhaka' AS t
     ), people AS (
       SELECT id, name, created_at FROM store_members WHERE store_id = $1 AND removed_at IS NULL
       UNION ALL
       SELECT m.id, m.name, m.created_at FROM store_members m
       WHERE m.store_id = $1 AND m.removed_at IS NOT NULL
         AND EXISTS (SELECT 1 FROM leads l, since WHERE l.store_id = $1
           AND (l.called_by_member_id = m.id OR l.booked_by_member_id = m.id) AND l.updated_at >= since.t)
     ), base AS (
       SELECT * FROM leads, since WHERE leads.store_id = $1 AND leads.source IS DISTINCT FROM 'test'
     )
     SELECT p.id AS member_id, p.name,
       (SELECT count(*) FROM base b WHERE b.assigned_member_id = p.id AND b.created_at >= b.t)::int AS assigned,
       (SELECT count(*) FROM base b WHERE b.called_by_member_id = p.id AND b.called_at >= b.t)::int AS called,
       (SELECT count(*) FROM base b WHERE b.called_by_member_id = p.id AND b.called_at >= b.t AND b.call_status = 'confirmed')::int AS confirmed,
       (SELECT count(*) FROM base b WHERE b.called_by_member_id = p.id AND b.called_at >= b.t AND b.call_status = 'fake')::int AS fake,
       (SELECT count(*) FROM base b WHERE b.booked_by_member_id = p.id AND b.courier_booked_at >= b.t)::int AS booked,
       (SELECT count(*) FROM base b WHERE b.booked_by_member_id = p.id AND b.courier_booked_at >= b.t AND b.courier_status IN ('delivered', 'partial_delivered'))::int AS delivered,
       (SELECT count(*) FROM base b WHERE b.booked_by_member_id = p.id AND b.courier_booked_at >= b.t AND b.courier_status = 'cancelled')::int AS returned
     FROM people p
     UNION ALL
     SELECT NULL, '',
       0,
       (SELECT count(*) FROM base b WHERE b.called_by_member_id IS NULL AND b.called_at >= b.t AND b.call_status <> 'pending')::int,
       (SELECT count(*) FROM base b WHERE b.called_by_member_id IS NULL AND b.called_at >= b.t AND b.call_status = 'confirmed')::int,
       (SELECT count(*) FROM base b WHERE b.called_by_member_id IS NULL AND b.called_at >= b.t AND b.call_status = 'fake')::int,
       (SELECT count(*) FROM base b WHERE b.booked_by_member_id IS NULL AND b.courier_booked_at >= b.t)::int,
       (SELECT count(*) FROM base b WHERE b.booked_by_member_id IS NULL AND b.courier_booked_at >= b.t AND b.courier_status IN ('delivered', 'partial_delivered'))::int,
       (SELECT count(*) FROM base b WHERE b.booked_by_member_id IS NULL AND b.courier_booked_at >= b.t AND b.courier_status = 'cancelled')::int`,
    [storeId, days],
  )) as Record<string, unknown>[];
  return rows.map((row) => ({
    memberId: row.member_id ? String(row.member_id) : null,
    name: String(row.name ?? ""),
    assigned: Number(row.assigned ?? 0),
    called: Number(row.called ?? 0),
    confirmed: Number(row.confirmed ?? 0),
    fake: Number(row.fake ?? 0),
    booked: Number(row.booked ?? 0),
    delivered: Number(row.delivered ?? 0),
    returned: Number(row.returned ?? 0),
  }));
}
