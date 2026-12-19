import { getSql } from "@/lib/db";

export const REPORT_KINDS = ["bug", "question", "idea", "deletion"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];
export const REPORT_STATUSES = ["open", "in_progress", "resolved"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** Reports one shop may send in a day, so a stuck button can't flood the inbox. */
export const REPORTS_PER_DAY = 10;

export type SupportReport = {
  id: string;
  storeId: string;
  storeName: string;
  storeEmail: string;
  kind: ReportKind;
  subject: string;
  message: string;
  page: string | null;
  contactPhone: string | null;
  userAgent: string | null;
  status: ReportStatus;
  adminReply: string | null;
  repliedAt: string | null;
  storeSeen: boolean;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

const iso = (value: unknown) => (value ? new Date(String(value)).toISOString() : null);

function mapReport(raw: unknown): SupportReport {
  const row = raw as Record<string, unknown>;
  const kind = REPORT_KINDS.includes(row.kind as ReportKind) ? (row.kind as ReportKind) : "bug";
  const status = REPORT_STATUSES.includes(row.status as ReportStatus) ? (row.status as ReportStatus) : "open";
  return {
    id: String(row.id),
    storeId: String(row.store_id),
    storeName: String(row.store_name ?? ""),
    storeEmail: String(row.store_email ?? ""),
    kind,
    subject: String(row.subject ?? ""),
    message: String(row.message ?? ""),
    page: row.page ? String(row.page) : null,
    contactPhone: row.contact_phone ? String(row.contact_phone) : null,
    userAgent: row.user_agent ? String(row.user_agent) : null,
    status,
    adminReply: row.admin_reply ? String(row.admin_reply) : null,
    repliedAt: iso(row.replied_at),
    storeSeen: row.store_seen !== false,
    resolvedAt: iso(row.resolved_at),
    createdAt: iso(row.created_at) ?? new Date(0).toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date(0).toISOString(),
  };
}

const SELECT = `SELECT r.*, s.name AS store_name, s.email AS store_email
  FROM support_reports r JOIN stores s ON s.id = r.store_id`;

export async function reportsSentToday(storeId: string): Promise<number> {
  const rows = await getSql().query(
    `SELECT count(*)::int AS n FROM support_reports WHERE store_id = $1 AND created_at > now() - interval '24 hours'`,
    [storeId],
  );
  return Number((rows[0] as { n?: number } | undefined)?.n ?? 0);
}

export async function createReport(input: {
  storeId: string;
  kind: ReportKind;
  subject: string;
  message: string;
  page: string | null;
  contactPhone: string | null;
  userAgent: string | null;
}): Promise<SupportReport> {
  const sql = getSql();
  const rows = await sql.query(
    `INSERT INTO support_reports (store_id, kind, subject, message, page, contact_phone, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [input.storeId, input.kind, input.subject, input.message, input.page, input.contactPhone, input.userAgent],
  );
  const id = String((rows[0] as { id: string }).id);
  const [row] = await sql.query(`${SELECT} WHERE r.id = $1`, [id]);
  return mapReport(row);
}

export async function listStoreReports(storeId: string): Promise<SupportReport[]> {
  const rows = await getSql().query(`${SELECT} WHERE r.store_id = $1 ORDER BY r.created_at DESC LIMIT 30`, [storeId]);
  return rows.map(mapReport);
}

/** Replies the shop has not opened yet. */
export async function unseenReplyCount(storeId: string): Promise<number> {
  const rows = await getSql().query(
    `SELECT count(*)::int AS n FROM support_reports WHERE store_id = $1 AND store_seen = false`,
    [storeId],
  );
  return Number((rows[0] as { n?: number } | undefined)?.n ?? 0);
}

export async function markRepliesSeen(storeId: string): Promise<void> {
  await getSql().query(`UPDATE support_reports SET store_seen = true WHERE store_id = $1 AND store_seen = false`, [storeId]);
}

export async function listAllReports(status: ReportStatus | "active" | null): Promise<SupportReport[]> {
  const where =
    status === "active" ? `WHERE r.status <> 'resolved'` : status ? `WHERE r.status = $1` : "";
  const params = status && status !== "active" ? [status] : [];
  const rows = await getSql().query(
    `${SELECT} ${where} ORDER BY (r.status = 'resolved'), r.created_at DESC LIMIT 200`,
    params,
  );
  return rows.map(mapReport);
}

export async function openReportCount(): Promise<number> {
  const rows = await getSql().query(`SELECT count(*)::int AS n FROM support_reports WHERE status <> 'resolved'`);
  return Number((rows[0] as { n?: number } | undefined)?.n ?? 0);
}

export async function updateReport(
  id: string,
  input: { status?: ReportStatus; reply?: string | null },
): Promise<SupportReport | null> {
  const sql = getSql();
  const hasReply = input.reply !== undefined;
  const rows = await sql.query(
    `UPDATE support_reports SET
       status = COALESCE($2, status),
       resolved_at = CASE WHEN $2 = 'resolved' THEN COALESCE(resolved_at, now())
                          WHEN $2 IS NOT NULL THEN NULL ELSE resolved_at END,
       admin_reply = CASE WHEN $3::boolean THEN $4 ELSE admin_reply END,
       replied_at = CASE WHEN $3::boolean AND $4 IS NOT NULL THEN now() ELSE replied_at END,
       store_seen = CASE WHEN ($3::boolean AND $4 IS NOT NULL) OR $2 = 'resolved' THEN false ELSE store_seen END,
       updated_at = now()
     WHERE id = $1 RETURNING id`,
    [id, input.status ?? null, hasReply, hasReply ? input.reply || null : null],
  );
  if (!rows.length) return null;
  const [row] = await sql.query(`${SELECT} WHERE r.id = $1`, [id]);
  return mapReport(row);
}
