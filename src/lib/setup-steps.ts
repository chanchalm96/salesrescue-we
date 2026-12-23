import "server-only";

import { getSql } from "@/lib/db";
import type { StoreRecord } from "@/lib/stores";

/** The few things a new shop has to do before SalesRescue starts earning its price. */
export const SETUP_STEP_KEYS = ["orders", "sms", "booking", "advance", "alerts"] as const;
export type SetupStepKey = (typeof SETUP_STEP_KEYS)[number];
export type SetupStep = { key: SetupStepKey; done: boolean };

/** Bangla labels, shared by the dashboard checklist and the reminder emails. */
export const SETUP_STEP_BN: Record<SetupStepKey, { title: string; why: string }> = {
  orders: {
    title: "সাইট বা Facebook পেজ যুক্ত করা",
    why: "প্লাগইন বসান বা অর্ডার লিংক পেজে দিন, তাহলেই অর্ডার আর অসম্পূর্ণ চেকআউট আসা শুরু হবে।",
  },
  sms: {
    title: "SMS গেটওয়ে যুক্ত করা",
    why: "অর্ডার শেষ না করা ক্রেতাকে বাংলা SMS যাবে, হারানো বিক্রি ফেরত আসবে।",
  },
  booking: {
    title: "Steadfast, Pathao বা Carrybee যুক্ত করা",
    why: "কনফার্ম হওয়া অর্ডার এক ক্লিকে কুরিয়ারে যাবে, ডেলিভারির খবরও নিজে থেকে আসবে।",
  },
  advance: {
    title: "অগ্রিমের bKash বা Nagad নম্বর দেওয়া",
    why: "ঝুঁকির অর্ডারে ক্রেতা ডেলিভারি চার্জ অগ্রিম পাঠাতে পারবেন, ফেক অর্ডার কমবে।",
  },
  alerts: {
    title: "নোটিফিকেশন চালু করা",
    why: "অ্যাপ, ব্রাউজার বা Telegram-এ নতুন অর্ডারের খবর সাথে সাথে পাবেন।",
  },
};

export async function setupSteps(store: StoreRecord): Promise<SetupStep[]> {
  const rows = (await getSql().query(
    `SELECT
       EXISTS (SELECT 1 FROM leads WHERE store_id = $1 AND source IS DISTINCT FROM 'test') AS has_leads,
       EXISTS (SELECT 1 FROM push_subscriptions WHERE store_id = $1)
         OR EXISTS (SELECT 1 FROM app_push_tokens WHERE store_id = $1) AS has_push`,
    [store.id],
  )) as Record<string, unknown>[];
  const row = rows[0] ?? {};
  const telegram = Boolean(store.telegramBotToken?.trim() && store.telegramChatId?.trim());
  const done: Record<SetupStepKey, boolean> = {
    orders: row.has_leads === true || Boolean(store.pluginVersion),
    sms: store.smsProvider !== "none" && Boolean(store.smsApiKey?.trim()),
    booking: Boolean(store.courierBooking),
    advance: Boolean(store.bkashNumber?.trim() || store.nagadNumber?.trim()),
    alerts: row.has_push === true || telegram,
  };
  return SETUP_STEP_KEYS.map((key) => ({ key, done: done[key] }));
}
