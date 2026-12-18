import "server-only";

import { hashIp, requestClientIp } from "@/lib/courier-access";
import { asText, getSql } from "@/lib/db";

export type AuditActor =
  | { type: "admin"; id: string; label: string }
  | { type: "impersonation"; id: string; label: string }
  | { type: "store"; id: string; label: string }
  | { type: "system"; label?: string }
  | { type: "anonymous"; label?: string };

export type AuditEntry = {
  actor: AuditActor;
  action: string;
  storeId?: string | null;
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
  request?: Request;
};

const SECRET_KEYS = /password|token|secret|api_?key|code/i;

/** Drops anything that looks like a secret before it is stored. */
function scrub(details: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(details)) {
    if (value === undefined) continue;
    out[key] = SECRET_KEYS.test(key) ? "[redacted]" : value;
  }
  return out;
}

/**
 * Writes one audit row. Never throws: a failed audit write must not undo the action the
 * admin just took, but it is logged so it can be noticed.
 */
export async function audit(entry: AuditEntry): Promise<void> {
  try {
    const sql = getSql();
    const actor = entry.actor;
    await sql.query(
      `INSERT INTO audit_logs (actor_type, actor_id, actor_label, store_id, action, target_type, target_id, details, ip_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)`,
      [
        actor.type,
        "id" in actor ? actor.id : null,
        actor.label ?? null,
        entry.storeId ?? null,
        entry.action,
        entry.targetType ?? null,
        entry.targetId ?? null,
        JSON.stringify(scrub(entry.details ?? {})),
        entry.request ? hashIp(requestClientIp(entry.request)) : null,
      ],
    );
  } catch (error) {
    console.error("audit write failed", entry.action, error instanceof Error ? error.message : error);
  }
}

export type AuditRow = {
  id: string;
  actorType: string;
  actorLabel: string | null;
  storeId: string | null;
  storeName: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
};

export async function listAuditLogs(options: { storeId?: string; action?: string; limit?: number } = {}): Promise<AuditRow[]> {
  const sql = getSql();
  const where: string[] = [];
  const params: unknown[] = [];
  if (options.storeId) {
    params.push(options.storeId);
    where.push(`a.store_id = $${params.length}`);
  }
  if (options.action) {
    params.push(`${options.action}%`);
    where.push(`a.action LIKE $${params.length}`);
  }
  params.push(Math.min(Math.max(options.limit ?? 200, 1), 500));
  const rows = await sql.query(
    `SELECT a.id, a.actor_type, a.actor_label, a.store_id, s.name AS store_name, a.action,
            a.target_type, a.target_id, a.details, a.created_at
     FROM audit_logs a
     LEFT JOIN stores s ON s.id = a.store_id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY a.created_at DESC
     LIMIT $${params.length}`,
    params,
  );
  return (Array.isArray(rows) ? rows : []).map((raw) => {
    const row = raw as Record<string, unknown>;
    return {
      id: String(row.id),
      actorType: String(row.actor_type),
      actorLabel: asText(row.actor_label),
      storeId: asText(row.store_id),
      storeName: asText(row.store_name),
      action: String(row.action),
      targetType: asText(row.target_type),
      targetId: asText(row.target_id),
      details: (row.details && typeof row.details === "object" ? row.details : {}) as Record<string, unknown>,
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    };
  });
}
