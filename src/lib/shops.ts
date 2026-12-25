import "server-only";

import { randomUUID } from "node:crypto";
import { hasFeature, storePlanLimits } from "@/lib/billing";
import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import type { StoreRecord } from "@/lib/stores";

/**
 * Several shops under one login. Shops that share stores.account_group belong to the same owner:
 * the owner links a shop once with that shop's own login, then switches between them in one tap.
 * Each shop keeps its own plan, data, team and settings.
 */
export type ShopChoice = { id: string; name: string; current: boolean };

export const NOT_OWNER_SWITCH = "দোকান বদলানো শুধু মালিকের লগইনে করা যায়।";

/** Switching and linking are for the owner's own login, never a moderator or the admin's view-as. */
export function assertShopOwner(store: StoreRecord) {
  if (store.memberId || store.impersonatedBy) throw new HttpError(403, NOT_OWNER_SWITCH);
}

async function groupOf(storeId: string): Promise<string | null> {
  const rows = await getSql().query(`SELECT account_group FROM stores WHERE id = $1`, [storeId]);
  const row = Array.isArray(rows) ? (rows[0] as { account_group?: string | null } | undefined) : undefined;
  return row?.account_group ?? null;
}

export async function listShops(store: StoreRecord): Promise<ShopChoice[]> {
  const group = await groupOf(store.id);
  if (!group) return [{ id: store.id, name: store.name, current: true }];
  const rows = await getSql().query(`SELECT id, name FROM stores WHERE account_group = $1 ORDER BY created_at`, [group]);
  return (Array.isArray(rows) ? rows : []).map((r) => {
    const row = r as { id: string; name: string };
    return { id: row.id, name: row.name, current: row.id === store.id };
  });
}

/** Linking needs the multi-shop feature on the shop doing it (Pro and trial). */
export async function canLinkShops(store: StoreRecord): Promise<boolean> {
  return hasFeature(await storePlanLimits(store), "multi_shop");
}

/** Puts `other` (already proven with its own login) in the same group as `store`, merging groups. */
export async function linkShop(store: StoreRecord, other: StoreRecord): Promise<void> {
  if (other.id === store.id) throw new HttpError(400, "এটা তো এই দোকানই। অন্য দোকানের লগইন দিন।");
  const [mine, theirs] = await Promise.all([groupOf(store.id), groupOf(other.id)]);
  const group = mine ?? theirs ?? randomUUID();
  await getSql().query(
    `UPDATE stores SET account_group = $1
     WHERE id = ANY($2::uuid[]) OR (account_group IS NOT NULL AND account_group = ANY($3::uuid[]))`,
    [group, [store.id, other.id], [mine, theirs].filter(Boolean)],
  );
}

/** Takes a shop out of the group; a group left with one shop is dissolved. */
export async function unlinkShop(store: StoreRecord, targetId: string): Promise<void> {
  const group = await groupOf(store.id);
  if (!group) return;
  const sql = getSql();
  await sql.query(`UPDATE stores SET account_group = NULL WHERE id = $1 AND account_group = $2`, [targetId, group]);
  await sql.query(
    `UPDATE stores SET account_group = NULL
     WHERE account_group = $1 AND (SELECT COUNT(*) FROM stores WHERE account_group = $1) < 2`,
    [group],
  );
}

/** The shop to switch to, only if it is in the same group as the current one. */
export async function switchTarget(store: StoreRecord, targetId: string): Promise<string> {
  const group = await groupOf(store.id);
  if (!group) throw new HttpError(404, "এই দোকান আপনার তালিকায় নেই।");
  const rows = await getSql().query(`SELECT id FROM stores WHERE id = $1 AND account_group = $2`, [targetId, group]);
  if (!Array.isArray(rows) || !rows.length) throw new HttpError(404, "এই দোকান আপনার তালিকায় নেই।");
  return targetId;
}
