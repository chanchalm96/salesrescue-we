import "server-only";

import { randomInt } from "node:crypto";
import { storeIsServed } from "@/lib/billing";
import { getSql } from "@/lib/db";
import { collectChatLead, firstDelivery, graph, markReplied, messengerConfigured, openToken, sealToken } from "@/lib/messenger";
import { findStoreById } from "@/lib/stores";

/**
 * WhatsApp auto-collect (WhatsApp Business Platform, Cloud API). A shop connects its number with
 * Meta's Embedded Signup; Meta then sends buyer messages to the same webhook as Messenger
 * (object "whatsapp_business_account"). A phone number in the chat becomes a lead, like Messenger.
 *
 * Needs META_APP_ID, META_APP_SECRET and META_WA_CONFIG_ID (the Embedded Signup configuration).
 */

export const DEFAULT_WA_REPLY = "ধন্যবাদ! আপনার অর্ডারের তথ্য পেয়েছি। আমাদের টিম শিগগিরই কল করে কনফার্ম করবে।";

export function whatsappConfigured(): boolean {
  return messengerConfigured() && Boolean((process.env.META_WA_CONFIG_ID ?? "").trim());
}

export function whatsappSignupConfig(): { appId: string; configId: string } | null {
  if (!whatsappConfigured()) return null;
  return { appId: process.env.META_APP_ID ?? "", configId: (process.env.META_WA_CONFIG_ID ?? "").trim() };
}

export type WhatsappNumber = {
  phoneNumberId: string;
  displayPhone: string;
  verifiedName: string;
  active: boolean;
  autoReply: boolean;
  autoReplyText: string | null;
  leadsCount: number;
  lastMessageAt: string | null;
  lastError: string | null;
};

const FIELDS = "phone_number_id, display_phone, verified_name, active, auto_reply, auto_reply_text, leads_count, last_message_at, last_error";

function mapNumber(row: Record<string, unknown>): WhatsappNumber {
  return {
    phoneNumberId: String(row.phone_number_id),
    displayPhone: String(row.display_phone ?? ""),
    verifiedName: String(row.verified_name ?? ""),
    active: Boolean(row.active),
    autoReply: Boolean(row.auto_reply),
    autoReplyText: row.auto_reply_text ? String(row.auto_reply_text) : null,
    leadsCount: Number(row.leads_count ?? 0),
    lastMessageAt: row.last_message_at ? new Date(String(row.last_message_at)).toISOString() : null,
    lastError: row.last_error ? String(row.last_error) : null,
  };
}

export async function listNumbers(storeId: string): Promise<WhatsappNumber[]> {
  const rows = await getSql().query(`SELECT ${FIELDS} FROM whatsapp_numbers WHERE store_id = $1 ORDER BY created_at`, [storeId]);
  return (rows as Record<string, unknown>[]).map(mapNumber);
}

export class NumberTakenError extends Error {}

/**
 * Embedded Signup finished in the browser: swap the code for a business token, subscribe our app
 * to the WhatsApp account, register the number for the Cloud API, and save it (switched on).
 */
export async function connectNumber(storeId: string, code: string, wabaId: string, phoneNumberId: string): Promise<void> {
  const sql = getSql();
  const taken = await sql.query(`SELECT 1 FROM whatsapp_numbers WHERE phone_number_id = $1 AND active AND store_id <> $2 LIMIT 1`, [phoneNumberId, storeId]);
  if (taken.length) throw new NumberTakenError("number connected to another shop");

  const { access_token: token } = await graph<{ access_token: string }>("oauth/access_token", {
    params: { client_id: process.env.META_APP_ID ?? "", client_secret: process.env.META_APP_SECRET ?? "", code },
  });
  await graph(`${wabaId}/subscribed_apps`, { method: "POST", params: { access_token: token } });
  // A number moved from the WhatsApp Business app (coexistence) is already registered: that error is fine.
  await graph(`${phoneNumberId}/register`, {
    method: "POST",
    params: { access_token: token },
    body: { messaging_product: "whatsapp", pin: String(randomInt(100000, 1000000)) },
  }).catch(() => undefined);
  const info = await graph<{ display_phone_number?: string; verified_name?: string }>(phoneNumberId, {
    params: { fields: "display_phone_number,verified_name", access_token: token },
  }).catch(() => ({}) as { display_phone_number?: string; verified_name?: string });

  await sql.query(
    `INSERT INTO whatsapp_numbers (store_id, phone_number_id, waba_id, display_phone, verified_name, access_token, active)
     VALUES ($1, $2, $3, $4, $5, $6, true)
     ON CONFLICT (store_id, phone_number_id) DO UPDATE SET waba_id = EXCLUDED.waba_id, display_phone = EXCLUDED.display_phone,
       verified_name = EXCLUDED.verified_name, access_token = EXCLUDED.access_token, active = true, last_error = NULL, updated_at = now()`,
    [storeId, phoneNumberId, wabaId, (info.display_phone_number ?? "").slice(0, 40), (info.verified_name ?? "").slice(0, 200), sealToken(token)],
  );
}

export async function setNumberActive(storeId: string, phoneNumberId: string, active: boolean): Promise<void> {
  const sql = getSql();
  if (active) {
    const taken = await sql.query(`SELECT 1 FROM whatsapp_numbers WHERE phone_number_id = $1 AND active AND store_id <> $2 LIMIT 1`, [phoneNumberId, storeId]);
    if (taken.length) throw new NumberTakenError("number connected to another shop");
  }
  await sql.query(`UPDATE whatsapp_numbers SET active = $3, updated_at = now() WHERE store_id = $1 AND phone_number_id = $2`, [storeId, phoneNumberId, active]);
}

export async function removeNumber(storeId: string, phoneNumberId: string): Promise<void> {
  await getSql().query(`DELETE FROM whatsapp_numbers WHERE store_id = $1 AND phone_number_id = $2`, [storeId, phoneNumberId]);
}

export async function updateNumberSettings(storeId: string, phoneNumberId: string, autoReply: boolean, text: string | null): Promise<void> {
  await getSql().query(
    `UPDATE whatsapp_numbers SET auto_reply = $3, auto_reply_text = $4, updated_at = now() WHERE store_id = $1 AND phone_number_id = $2`,
    [storeId, phoneNumberId, autoReply, text],
  );
}

// ── Webhook (object "whatsapp_business_account") ──

type WaMessage = { from?: string; id?: string; type?: string; text?: { body?: string } };
type WaChange = {
  field?: string;
  value?: {
    metadata?: { phone_number_id?: string };
    contacts?: { wa_id?: string; profile?: { name?: string } }[];
    messages?: WaMessage[];
  };
};
export type WaWebhookBody = { object?: string; entry?: { id?: string; changes?: WaChange[] }[] };

export async function handleWhatsappWebhook(body: WaWebhookBody): Promise<number> {
  if (body.object !== "whatsapp_business_account" || !Array.isArray(body.entry)) return 0;
  let handled = 0;
  for (const entry of body.entry) {
    for (const change of entry.changes ?? []) {
      if (change.field !== "messages") continue;
      const phoneNumberId = String(change.value?.metadata?.phone_number_id ?? "");
      for (const message of change.value?.messages ?? []) {
        const text = message.type === "text" ? message.text?.body : undefined;
        const from = String(message.from ?? "");
        if (!phoneNumberId || !from || !text) continue;
        const name = change.value?.contacts?.find((c) => c.wa_id === from)?.profile?.name ?? null;
        try {
          if (await handleWaMessage(phoneNumberId, from, message.id ?? null, text, name)) handled += 1;
        } catch (error) {
          await getSql()
            .query(`UPDATE whatsapp_numbers SET last_error = $2 WHERE phone_number_id = $1 AND active`, [phoneNumberId, String(error instanceof Error ? error.message : error).slice(0, 300)])
            .catch(() => undefined);
        }
      }
    }
  }
  return handled;
}

/** "8801712345678" → "01712345678", so a buyer who sends no number is still a lead (their WhatsApp number). */
function localNumber(waId: string): string | null {
  const digits = waId.replace(/\D/g, "");
  return /^8801[3-9]\d{8}$/.test(digits) ? digits.slice(2) : null;
}

async function handleWaMessage(phoneNumberId: string, from: string, mid: string | null, text: string, profileName: string | null): Promise<boolean> {
  const sql = getSql();
  if (!(await firstDelivery(mid))) return false;
  const rows = await sql.query(
    `SELECT store_id, access_token, auto_reply, auto_reply_text FROM whatsapp_numbers WHERE phone_number_id = $1 AND active LIMIT 1`,
    [phoneNumberId],
  );
  const number = rows[0] as { store_id: string; access_token: string; auto_reply: boolean; auto_reply_text: string | null } | undefined;
  if (!number) return false;
  const store = await findStoreById(String(number.store_id));
  if (!store || !storeIsServed(store)) return false;
  await sql.query(`UPDATE whatsapp_numbers SET last_message_at = now() WHERE phone_number_id = $1 AND active`, [phoneNumberId]);

  // On WhatsApp the sender's own number is known. It counts as the phone once the buyer gives an
  // address or product (a bare "hi" or "price?" is not an order).
  const own = localNumber(from);
  const result = await collectChatLead({
    store,
    channelId: `wa:${phoneNumberId}`,
    userId: from,
    text,
    source: "whatsapp",
    profileName,
    fallbackPhone: own,
  });
  if (!result.lead) return result.updated;
  await sql.query(`UPDATE whatsapp_numbers SET leads_count = leads_count + 1 WHERE phone_number_id = $1 AND active`, [phoneNumberId]);

  if (number.auto_reply && result.reply) {
    await graph(`${phoneNumberId}/messages`, {
      method: "POST",
      params: { access_token: openToken(number.access_token) },
      body: { messaging_product: "whatsapp", to: from, type: "text", text: { body: (number.auto_reply_text || DEFAULT_WA_REPLY).slice(0, 1000) } },
    })
      .then(() => markReplied(`wa:${phoneNumberId}`, from))
      .catch(() => undefined);
  }
  return true;
}
