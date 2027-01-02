-- SalesRescue Phase 1 schema. Safe to run more than once.

CREATE TABLE IF NOT EXISTS stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  owner_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone TEXT,
  platform TEXT NOT NULL DEFAULT 'custom',
  api_key TEXT NOT NULL UNIQUE,
  partial_cod_enabled BOOLEAN NOT NULL DEFAULT true,
  risk_threshold INT NOT NULL DEFAULT 60,
  dhaka_advance INT NOT NULL DEFAULT 70,
  outside_dhaka_advance INT NOT NULL DEFAULT 130,
  bkash_number TEXT,
  nagad_number TEXT,
  sms_provider TEXT NOT NULL DEFAULT 'none',
  sms_api_key TEXT,
  sms_sender_id TEXT,
  sms_delay_minutes INT NOT NULL DEFAULT 30,
  sms_template_bn TEXT,
  courier_api_provider TEXT NOT NULL DEFAULT 'manual',
  courier_api_key TEXT,
  telegram_bot_token TEXT,
  telegram_chat_id TEXT,
  avg_return_cost INT NOT NULL DEFAULT 130,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  source TEXT,
  customer_name TEXT,
  phone_raw TEXT,
  phone_normalized TEXT,
  address TEXT,
  district TEXT,
  is_dhaka BOOLEAN NOT NULL DEFAULT true,
  product_summary TEXT,
  cart_value INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'incomplete',
  risk_score INT NOT NULL DEFAULT 50,
  risk_level TEXT NOT NULL DEFAULT 'medium',
  courier_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  cod_decision TEXT NOT NULL DEFAULT 'full_cod',
  advance_required INT NOT NULL DEFAULT 0,
  advance_trx_id TEXT,
  sms_status TEXT NOT NULL DEFAULT 'pending',
  sms_sent_at TIMESTAMPTZ,
  external_order_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS blacklist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  phone_normalized TEXT NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (store_id, phone_normalized)
);

CREATE TABLE IF NOT EXISTS courier_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  phone_normalized TEXT NOT NULL,
  total_orders INT NOT NULL DEFAULT 0,
  delivered_orders INT NOT NULL DEFAULT 0,
  cancelled_orders INT NOT NULL DEFAULT 0,
  success_ratio INT,
  provider_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  source TEXT NOT NULL DEFAULT 'unverified',
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS leads_store_created_idx ON leads (store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS leads_store_phone_idx ON leads (store_id, phone_normalized);
CREATE INDEX IF NOT EXISTS leads_store_status_sms_idx ON leads (store_id, status, sms_status);
CREATE INDEX IF NOT EXISTS blacklist_store_phone_idx ON blacklist (store_id, phone_normalized);
CREATE INDEX IF NOT EXISTS courier_checks_store_phone_idx ON courier_checks (store_id, phone_normalized, checked_at DESC);
CREATE INDEX IF NOT EXISTS sessions_store_idx ON sessions (store_id);

CREATE TABLE IF NOT EXISTS public_fraud_cache (
  phone TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public_rate_limits (
  ip_hash TEXT NOT NULL,
  day_key TEXT NOT NULL,
  count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (ip_hash, day_key)
);

CREATE TABLE IF NOT EXISTS store_courier_quota (
  store_id TEXT NOT NULL,
  day_key TEXT NOT NULL,
  count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (store_id, day_key)
);

CREATE TABLE IF NOT EXISTS demo_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  store_link TEXT NOT NULL,
  daily_orders INT NOT NULL,
  whatsapp TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'bn',
  ip_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS demo_requests_created_idx ON demo_requests (created_at DESC);

-- Phase 2: two-step follow-up and checkout monitor.
ALTER TABLE stores ADD COLUMN IF NOT EXISTS followup_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS followup_min_cart INT NOT NULL DEFAULT 1500;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS followup_delay_hours INT NOT NULL DEFAULT 8;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS followup_template_bn TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS checkout_url TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS checkout_fail_count INT NOT NULL DEFAULT 0;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS checkout_alert_open BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS checkout_checked_at TIMESTAMPTZ;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS checkout_last_error TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS followup_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS followup_sent_at TIMESTAMPTZ;

-- Phase 3: super-admin panel, plans and monthly billing.
CREATE TABLE IF NOT EXISTS plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  price_monthly INT NOT NULL DEFAULT 0,
  description TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO plans (name, price_monthly, description, sort_order)
SELECT 'স্ট্যান্ডার্ড', 5000, 'অসম্পূর্ণ অর্ডার রিকভারি, ফ্রড চেক, SMS ও টেলিগ্রাম রিপোর্ট', 1
WHERE NOT EXISTS (SELECT 1 FROM plans);

CREATE TABLE IF NOT EXISTS admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS platform_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE stores ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES plans (id) ON DELETE SET NULL;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS paid_until TIMESTAMPTZ;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS suspended BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS website_url TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS admin_note TEXT;

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  plan_id UUID REFERENCES plans (id) ON DELETE SET NULL,
  amount INT NOT NULL DEFAULT 0,
  months INT NOT NULL DEFAULT 1,
  method TEXT NOT NULL DEFAULT 'bkash',
  trx_id TEXT,
  sender_phone TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS payments_status_idx ON payments (status, created_at DESC);
CREATE INDEX IF NOT EXISTS payments_store_idx ON payments (store_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS payments_trx_unique ON payments (method, upper(trx_id))
  WHERE trx_id IS NOT NULL AND status <> 'rejected';

-- Phase 3b: super-admin 2FA, idle timeout, impersonation marker and audit log.
ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS totp_secret_enc TEXT;
ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS totp_pending_enc TEXT;
ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS totp_last_step BIGINT;
ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS recovery_codes TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE admin_sessions ADD COLUMN IF NOT EXISTS mfa_at TIMESTAMPTZ;
ALTER TABLE admin_sessions ADD COLUMN IF NOT EXISTS mfa_failures INT NOT NULL DEFAULT 0;
ALTER TABLE admin_sessions ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS impersonator_admin_id UUID REFERENCES admin_users (id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_type TEXT NOT NULL,
  actor_id UUID,
  actor_label TEXT,
  store_id UUID REFERENCES stores (id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  details JSONB NOT NULL DEFAULT '{}',
  ip_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS audit_logs_store_created_idx ON audit_logs (store_id, created_at DESC);

CREATE INDEX IF NOT EXISTS audit_logs_action_created_idx ON audit_logs (action, created_at DESC);

-- Phase 3c: "remember this device for 30 days" after a passed 2FA check.
CREATE TABLE IF NOT EXISTS admin_trusted_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_trusted_devices_admin_idx ON admin_trusted_devices (admin_id);

-- Phase 4: plan limits, feature flags and a 14-day free trial on self sign-up.
-- lead_limit: leads per month that get SMS/automation (NULL = unlimited); for the trial plan it
-- counts from sign-up. Leads above the limit are still saved and shown.
ALTER TABLE plans ADD COLUMN IF NOT EXISTS lead_limit INT;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS courier_checks_day INT NOT NULL DEFAULT 10;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS features TEXT[] NOT NULL DEFAULT ARRAY['followup', 'checkout_monitor', 'loss_report', 'telegram_reports'];
ALTER TABLE plans ADD COLUMN IF NOT EXISTS is_trial BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS is_popular BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS trial_used BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS stores_phone_idx ON stores (phone);

INSERT INTO plans (name, price_monthly, description, sort_order, is_active, is_trial, lead_limit, courier_checks_day, features)
SELECT 'ফ্রি ট্রায়াল', 0, '১৪ দিন সব ফিচার, কম সীমায়', 0, false, true, 100, 10,
       ARRAY['followup', 'checkout_monitor', 'loss_report', 'telegram_reports']
WHERE NOT EXISTS (SELECT 1 FROM plans WHERE is_trial);

-- One-time: create the Starter / Growth / Pro plans, move shops on the old "স্ট্যান্ডার্ড" plan to
-- Growth and stop selling it. Guarded by a marker so it never runs twice.
WITH go AS (
  SELECT 1 AS one WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'plans_v2_seeded')
), ins AS (
  INSERT INTO plans (name, price_monthly, description, sort_order, is_active, is_popular, lead_limit, courier_checks_day, features)
  SELECT v.name, v.price, v.descr, v.sort_order, true, v.popular, v.lead_limit, v.checks, v.features
  FROM (VALUES
    ('স্টার্টার', 990, 'নতুন ও ছোট দোকানের জন্য', 1, false, 300, 20, ARRAY['telegram_reports']),
    ('গ্রোথ', 2490, 'দিনে ২০–১০০ অর্ডারের দোকানের জন্য', 2, true, 1500, 100, ARRAY['followup', 'checkout_monitor', 'loss_report', 'telegram_reports']),
    ('প্রো', 4990, 'বড় দোকান ও একাধিক পেজের জন্য, অগ্রাধিকার সাপোর্টসহ', 3, false, NULL::int, 500, ARRAY['followup', 'checkout_monitor', 'loss_report', 'telegram_reports'])
  ) AS v (name, price, descr, sort_order, popular, lead_limit, checks, features)
  CROSS JOIN go
  RETURNING id, name
), moved AS (
  UPDATE stores SET plan_id = (SELECT id FROM ins WHERE name = 'গ্রোথ')
  WHERE plan_id IN (SELECT id FROM plans WHERE name = 'স্ট্যান্ডার্ড' AND NOT is_trial)
    AND EXISTS (SELECT 1 FROM ins)
  RETURNING id
), retired AS (
  UPDATE plans SET is_active = false
  WHERE name = 'স্ট্যান্ডার্ড' AND NOT is_trial AND EXISTS (SELECT 1 FROM go)
  RETURNING id
)
INSERT INTO platform_settings (key, value, updated_at)
SELECT 'plans_v2_seeded', 'yes', now() FROM go;

-- Phase 4: call status and note on each lead (set by the shop after a phone call).
ALTER TABLE leads ADD COLUMN IF NOT EXISTS call_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS call_note TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS called_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS leads_store_call_status_idx ON leads (store_id, call_status);

-- Phase 4: shop settings for WhatsApp templates, review link and allowed capture domains.
ALTER TABLE stores ADD COLUMN IF NOT EXISTS wa_templates JSONB;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS review_link TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS allowed_domains TEXT;

-- Phase 4: SMS campaigns (win-back and review requests) and who got each one.
CREATE TABLE IF NOT EXISTS campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  audience_days INT NOT NULL DEFAULT 90,
  recipients INT NOT NULL DEFAULT 0,
  sent INT NOT NULL DEFAULT 0,
  failed INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS campaigns_store_created_idx ON campaigns (store_id, created_at DESC);

CREATE TABLE IF NOT EXISTS campaign_sends (
  id BIGSERIAL PRIMARY KEY,
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  phone_normalized TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS campaign_sends_lookup_idx ON campaign_sends (store_id, kind, phone_normalized, created_at DESC);

-- Phase 4: promo codes for monthly payments.
CREATE TABLE IF NOT EXISTS promo_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  percent_off INT NOT NULL CHECK (percent_off BETWEEN 1 AND 100),
  max_uses INT,
  used_count INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS promo_code TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS discount INT NOT NULL DEFAULT 0;

-- One-time: give the "campaigns" feature to every plan that already has the follow-up SMS
-- (trial, Growth, Pro). The super admin can change it per plan afterwards.
WITH go AS (
  SELECT 1 AS one WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'campaigns_feature_v1')
), upd AS (
  UPDATE plans SET features = array_append(features, 'campaigns')
  WHERE 'followup' = ANY(features) AND NOT ('campaigns' = ANY(features)) AND EXISTS (SELECT 1 FROM go)
  RETURNING id
)
INSERT INTO platform_settings (key, value, updated_at)
SELECT 'campaigns_feature_v1', 'yes', now() FROM go;

-- Phase 5: visits per lead, callback time, faster per-phone history lookups.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS attempt_count INT NOT NULL DEFAULT 1;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS callback_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS leads_store_phone_idx ON leads (store_id, phone_normalized, created_at DESC);
CREATE INDEX IF NOT EXISTS leads_store_callback_idx ON leads (store_id, callback_at) WHERE call_status = 'callback';

-- Phase 6: problem reports sent from the shop panel to Super Admin.
CREATE TABLE IF NOT EXISTS support_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'bug',
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  page TEXT,
  contact_phone TEXT,
  user_agent TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  admin_reply TEXT,
  replied_at TIMESTAMPTZ,
  store_seen BOOLEAN NOT NULL DEFAULT true,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_reports_status_idx ON support_reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS support_reports_store_idx ON support_reports (store_id, created_at DESC);

-- Phase 7: WordPress/WooCommerce plugin.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS external_status TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS plugin_version TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS plugin_seen_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS leads_store_external_order_idx ON leads (store_id, external_order_id) WHERE external_order_id IS NOT NULL;

-- Messenger auto-collect: Facebook pages a shop connected, and the chat buffer per customer.
CREATE TABLE IF NOT EXISTS messenger_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  page_id TEXT NOT NULL,
  page_name TEXT NOT NULL DEFAULT '',
  access_token TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT false,
  auto_reply BOOLEAN NOT NULL DEFAULT true,
  auto_reply_text TEXT,
  leads_count INTEGER NOT NULL DEFAULT 0,
  last_message_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS messenger_pages_store_page_idx ON messenger_pages (store_id, page_id);
CREATE UNIQUE INDEX IF NOT EXISTS messenger_pages_active_page_idx ON messenger_pages (page_id) WHERE active;

CREATE TABLE IF NOT EXISTS messenger_threads (
  page_id TEXT NOT NULL,
  psid TEXT NOT NULL,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  buffer TEXT NOT NULL DEFAULT '',
  customer_name TEXT,
  lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
  replied_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (page_id, psid)
);
CREATE INDEX IF NOT EXISTS messenger_threads_updated_idx ON messenger_threads (updated_at);

CREATE TABLE IF NOT EXISTS messenger_events (
  mid TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messenger_events_created_idx ON messenger_events (created_at);

-- WhatsApp auto-collect: numbers connected with Embedded Signup. Chats reuse messenger_threads
-- (page_id = 'wa:' || phone_number_id, psid = buyer's WhatsApp number) and messenger_events.
CREATE TABLE IF NOT EXISTS whatsapp_numbers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  phone_number_id TEXT NOT NULL,
  waba_id TEXT NOT NULL,
  display_phone TEXT NOT NULL DEFAULT '',
  verified_name TEXT NOT NULL DEFAULT '',
  access_token TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  auto_reply BOOLEAN NOT NULL DEFAULT true,
  auto_reply_text TEXT,
  leads_count INTEGER NOT NULL DEFAULT 0,
  last_message_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_numbers_store_number_idx ON whatsapp_numbers (store_id, phone_number_id);
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_numbers_active_idx ON whatsapp_numbers (phone_number_id) WHERE active;

-- Create the WooCommerce order from a call-confirmed lead.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS cart_items JSONB;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS shipping_cost INTEGER NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS wc_order_state TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS wc_order_id TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS wc_order_number TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS wc_order_error TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS wc_order_requested_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS leads_wc_queue_idx ON leads (store_id, wc_order_requested_at) WHERE wc_order_state = 'queued';
ALTER TABLE stores ADD COLUMN IF NOT EXISTS auto_wc_order BOOLEAN NOT NULL DEFAULT false;
-- Make the WooCommerce order as soon as a lead typed in the panel is saved as "ordered" (off by default).
ALTER TABLE stores ADD COLUMN IF NOT EXISTS wc_order_on_save BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS auto_courier_book BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS otp_risky BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS plugin_site_url TEXT;

-- Phone/desktop push notifications for new leads (installable app).
CREATE TABLE IF NOT EXISTS app_secrets (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS push_subscriptions_store_idx ON push_subscriptions (store_id);

-- Website shops that also sell from a Facebook page see the Messenger setup too.
ALTER TABLE stores ADD COLUMN IF NOT EXISTS also_facebook BOOLEAN NOT NULL DEFAULT false;
-- Every platform the shop sells on (comma list); NULL means platform + also_facebook.
ALTER TABLE stores ADD COLUMN IF NOT EXISTS platforms TEXT;

-- Campaigns sent by hand over WhatsApp or imo (the owner taps each customer).
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS channel TEXT NOT NULL DEFAULT 'sms';

-- Past customers a shop adds by hand (pasted list or CSV) so win-back campaigns work from day one.
CREATE TABLE IF NOT EXISTS past_customers (
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  phone_normalized TEXT NOT NULL,
  customer_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (store_id, phone_normalized)
);

-- "Forgot password": one-time codes sent by email or SMS. Only the hash of the code is kept.
CREATE TABLE IF NOT EXISTS password_resets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS password_resets_identifier_idx ON password_resets (identifier, created_at DESC);

-- One row per account email that must go out only once (reminders, limit warnings).
CREATE TABLE IF NOT EXISTS email_log (
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  ref TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (store_id, kind, ref)
);

-- Courier booking (Steadfast first): the shop's own courier account, and each lead's parcel.
ALTER TABLE stores ADD COLUMN IF NOT EXISTS courier_booking_provider TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS courier_booking_keys TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS courier_webhook_token TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS courier_provider TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS courier_consignment_id TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS courier_tracking_code TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS courier_status TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS courier_cod INT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS courier_error TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS courier_booked_at TIMESTAMPTZ;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS courier_status_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS leads_courier_cid_idx ON leads (store_id, courier_consignment_id) WHERE courier_consignment_id IS NOT NULL;

-- Parcel updates to the customer: a public tracking link, a "sent" SMS and a delivery-problem SMS.
ALTER TABLE stores ADD COLUMN IF NOT EXISTS parcel_sms BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS ndr_sms BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS track_token TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS parcel_sms_at TIMESTAMPTZ;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS ndr_sms_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS leads_track_token_idx ON leads (track_token) WHERE track_token IS NOT NULL;

-- A third risk tier for very risky numbers: what to ask when the ratio is below red_threshold.
ALTER TABLE stores ADD COLUMN IF NOT EXISTS red_threshold INT NOT NULL DEFAULT 30;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS red_action TEXT NOT NULL DEFAULT 'advance';

-- COD money and profit (Phase C)
ALTER TABLE leads ADD COLUMN IF NOT EXISTS courier_charge INT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS courier_collected INT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS cod_settlement_id UUID;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS product_cost_pct INT NOT NULL DEFAULT 0;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS pack_cost INT NOT NULL DEFAULT 0;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS charge_dhaka INT NOT NULL DEFAULT 60;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS charge_outside INT NOT NULL DEFAULT 110;
CREATE TABLE IF NOT EXISTS cod_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  expected INT NOT NULL DEFAULT 0,
  received INT NOT NULL DEFAULT 0,
  parcels INT NOT NULL DEFAULT 0,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cod_settlements_store_idx ON cod_settlements (store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS leads_cod_open_idx ON leads (store_id) WHERE courier_consignment_id IS NOT NULL AND cod_settlement_id IS NULL;
CREATE TABLE IF NOT EXISTS store_month_costs (
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  month DATE NOT NULL,
  ad_spend INT NOT NULL DEFAULT 0,
  other_cost INT NOT NULL DEFAULT 0,
  PRIMARY KEY (store_id, month)
);
-- Each ad or other expense with its date; the month's totals in store_month_costs are their sum.
CREATE TABLE IF NOT EXISTS store_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  spent_on DATE NOT NULL,
  kind TEXT NOT NULL,
  amount INT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS store_expenses_store_day_idx ON store_expenses (store_id, spent_on);

-- Parcel labels: when the shop last printed a lead's label, so "print the rest" skips it.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS label_printed_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS leads_label_unprinted_idx ON leads (store_id) WHERE courier_consignment_id IS NOT NULL AND label_printed_at IS NULL;

-- Order-page OTP: a risky buyer confirms the number with an SMS code before the order is saved.
CREATE TABLE IF NOT EXISTS order_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  phone_normalized TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_otps_lookup_idx ON order_otps (store_id, phone_normalized, created_at DESC);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS otp_verified BOOLEAN NOT NULL DEFAULT false;

-- Shop logo, set from the app. Kept in its own table so store queries stay small.
CREATE TABLE IF NOT EXISTS store_logos (
  store_id UUID PRIMARY KEY REFERENCES stores (id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE stores ADD COLUMN IF NOT EXISTS logo_updated_at TIMESTAMPTZ;

-- Phones running the SalesRescue app, for Firebase (FCM) notifications.
CREATE TABLE IF NOT EXISTS app_push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL DEFAULT 'android',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_sent_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS app_push_tokens_store_idx ON app_push_tokens (store_id);
-- The app version on that phone (sent from 2.1.7 on) and the newest version it was told about.
ALTER TABLE app_push_tokens ADD COLUMN IF NOT EXISTS app_version TEXT;
ALTER TABLE app_push_tokens ADD COLUMN IF NOT EXISTS update_notified TEXT;

-- What the shop paid its supplier for this order (pick-n-drop / dropshipping); used in profit instead of the %.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS supplier_cost INT;

-- Steadfast rider pickups: the shop's saved pickup place, and each request it made.
ALTER TABLE stores ADD COLUMN IF NOT EXISTS courier_pickup JSONB;
CREATE TABLE IF NOT EXISTS courier_pickups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  courier_ref TEXT,
  quantity INT NOT NULL,
  address TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS courier_pickups_store_idx ON courier_pickups (store_id, created_at DESC);

-- Small place names learned from delivered parcels ("উত্তর সাতপাই" → নেত্রকোনা সদর, নেত্রকোনা), for address suggestions.
CREATE TABLE IF NOT EXISTS place_names (
  name_key TEXT NOT NULL,
  label TEXT NOT NULL,
  thana TEXT,
  thana_key TEXT GENERATED ALWAYS AS (COALESCE(thana, '')) STORED,
  district TEXT NOT NULL,
  hits INT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (name_key, district, thana_key)
);

-- Mini plan: was a cheap entry plan; since plans v3 (below) Starter took its place and Mini is no
-- longer sold. Created once (by name), switched off.
INSERT INTO plans (name, price_monthly, description, sort_order, is_active, is_popular, lead_limit, courier_checks_day, features)
SELECT 'মিনি', 490, 'দিনে ১০টার কম অর্ডারের দোকানের জন্য', 0, false, false, 300, 20, ARRAY['followup']
WHERE NOT EXISTS (SELECT 1 FROM plans WHERE name = 'মিনি');

-- Plans v3 (Dec 2026): three plans, Starter ৳490 / Growth ৳1,490 / Pro ৳2,990; Mini stops being sold.
-- Guarded by a marker so it runs once; later price edits from Super Admin are kept.
WITH go AS (
  SELECT 1 AS one WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'plans_v3')
), starter AS (
  UPDATE plans SET price_monthly = 490, description = 'নতুন ও দিনে ১০টার কম অর্ডারের দোকানের জন্য', sort_order = 1,
    lead_limit = 300, courier_checks_day = 20, features = ARRAY['followup', 'loss_report', 'telegram_reports']
  WHERE name = 'স্টার্টার' AND NOT is_trial AND EXISTS (SELECT 1 FROM go) RETURNING id
), growth AS (
  UPDATE plans SET price_monthly = 1490, description = 'দিনে ১০–১০০ অর্ডারের দোকানের জন্য'
  WHERE name = 'গ্রোথ' AND NOT is_trial AND EXISTS (SELECT 1 FROM go) RETURNING id
), pro AS (
  UPDATE plans SET price_monthly = 2990
  WHERE name = 'প্রো' AND NOT is_trial AND EXISTS (SELECT 1 FROM go) RETURNING id
), mini AS (
  UPDATE plans SET is_active = false
  WHERE name = 'মিনি' AND NOT is_trial AND EXISTS (SELECT 1 FROM go) RETURNING id
)
INSERT INTO platform_settings (key, value)
SELECT 'plans_v3', 'done' FROM go
ON CONFLICT (key) DO NOTHING;

-- Team: moderators the owner adds. They log in with their phone and a password the owner sets,
-- and see only the order pages. Removing one keeps the row (removed_at) so reports stay right.
CREATE TABLE IF NOT EXISTS store_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  removed_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS store_members_store_idx ON store_members (store_id);
CREATE INDEX IF NOT EXISTS store_members_phone_idx ON store_members (phone);
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS member_id UUID REFERENCES store_members (id) ON DELETE CASCADE;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS assigned_member_id UUID REFERENCES store_members (id) ON DELETE SET NULL;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS called_by_member_id UUID REFERENCES store_members (id) ON DELETE SET NULL;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS booked_by_member_id UUID REFERENCES store_members (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS leads_store_assigned_idx ON leads (store_id, assigned_member_id);
ALTER TABLE stores ADD COLUMN IF NOT EXISTS team_auto_assign BOOLEAN NOT NULL DEFAULT false;

-- Team is part of Growth, Pro and the free trial. Added once (marker), so a plan edited later in
-- Super Admin keeps its choice.
WITH go AS (
  SELECT 1 AS one WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'plans_team_added')
), upd AS (
  UPDATE plans SET features = array_append(features, 'team')
  WHERE (is_trial OR name IN ('গ্রোথ', 'প্রো')) AND NOT ('team' = ANY(features)) AND EXISTS (SELECT 1 FROM go)
  RETURNING id
)
INSERT INTO platform_settings (key, value, updated_at)
SELECT 'plans_team_added', 'yes', now() FROM go;

-- Stock: the shop's products and stock additions. What was sold is worked out from booked
-- parcels (product names in the order), so nothing has to be updated when a parcel moves.
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  aliases TEXT,
  low_alert INT NOT NULL DEFAULT 3,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_store_idx ON products (store_id);
CREATE TABLE IF NOT EXISTS stock_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  qty INT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stock_entries_product_idx ON stock_entries (product_id);

-- Stock sync for shops with a website (WooCommerce, Shopify, custom): the site's stock is the main
-- stock. SalesRescue keeps a copy of the site's products, and when an order that did not come from
-- the site (Facebook link, Messenger, WhatsApp, typed in) is booked, a "sold" move is queued for
-- the site; a returned parcel queues a "returned" move. The plugin, a custom site or SalesRescue
-- itself (Shopify) applies the moves.
ALTER TABLE stores ADD COLUMN IF NOT EXISTS stock_sync BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS stock_sync_since TIMESTAMPTZ;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS stock_catalog_at TIMESTAMPTZ;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS stock_low_alert INT NOT NULL DEFAULT 3;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS shopify_domain TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS shopify_token TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS shopify_location_id TEXT;
CREATE TABLE IF NOT EXISTS site_products (
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,
  name TEXT NOT NULL,
  sku TEXT,
  stock INT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (store_id, external_id)
);
CREATE TABLE IF NOT EXISTS stock_moves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,
  name TEXT NOT NULL,
  qty INT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  done_at TIMESTAMPTZ,
  UNIQUE (lead_id, external_id, kind)
);
CREATE INDEX IF NOT EXISTS stock_moves_store_status_idx ON stock_moves (store_id, status);

-- Landing pages: a product page per campaign, built from a ready design the shop fills in.
CREATE TABLE IF NOT EXISTS landing_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  design TEXT NOT NULL,
  -- Optional second design: visitors are split half and half, to see which one gets more orders.
  design_b TEXT,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (store_id, slug)
);
CREATE TABLE IF NOT EXISTS landing_stats (
  page_id UUID NOT NULL REFERENCES landing_pages (id) ON DELETE CASCADE,
  day DATE NOT NULL,
  design TEXT NOT NULL,
  views INT NOT NULL DEFAULT 0,
  orders INT NOT NULL DEFAULT 0,
  sales INT NOT NULL DEFAULT 0,
  PRIMARY KEY (page_id, day, design)
);
CREATE TABLE IF NOT EXISTS landing_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  bytes BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS landing_images_store_idx ON landing_images (store_id);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS landing_page_id UUID;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS landing_design TEXT;

-- A shop's own domain for its landing pages (e.g. order.myshop.com). The domain's home page
-- shows page_id; /<slug> shows the shop's other pages. Hostinger serves it as a parked domain.
CREATE TABLE IF NOT EXISTS landing_domains (
  store_id UUID PRIMARY KEY REFERENCES stores (id) ON DELETE CASCADE,
  domain TEXT NOT NULL UNIQUE,
  page_id UUID REFERENCES landing_pages (id) ON DELETE SET NULL,
  -- waiting: DNS not pointed yet; requested: pointed, waiting for us to connect it; active: live.
  status TEXT NOT NULL DEFAULT 'waiting',
  note TEXT,
  checked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- How-to videos (YouTube) shown in the shop panel and app "টিউটোরিয়াল" tab. Managed in super admin.
CREATE TABLE IF NOT EXISTS tutorials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  youtube_id TEXT NOT NULL UNIQUE,
  title_bn TEXT NOT NULL,
  title_en TEXT NOT NULL DEFAULT '',
  sort INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO tutorials (youtube_id, title_bn, title_en, sort) VALUES
  ('oHhJ52RpWqI', 'SalesRescue কী, কীভাবে লস বাঁচায়', 'What SalesRescue does', 10),
  ('UnH70uh-H-4', 'অ্যাপে ঝুঁকি চেক কীভাবে করবেন', 'How to run a risk check in the app', 20)
ON CONFLICT (youtube_id) DO NOTHING;

-- Network score: every shop's results for one phone number (counts only, see src/lib/network-score.ts).
CREATE INDEX IF NOT EXISTS leads_phone_idx ON leads (phone_normalized);
CREATE INDEX IF NOT EXISTS blacklist_phone_idx ON blacklist (phone_normalized);

-- Several shops under one login: shops with the same account_group can switch to each other (src/lib/shops.ts).
ALTER TABLE stores ADD COLUMN IF NOT EXISTS account_group UUID;
CREATE INDEX IF NOT EXISTS stores_account_group_idx ON stores (account_group) WHERE account_group IS NOT NULL;

-- VPN/proxy check on order pages (off by default; src/lib/vpn-check.ts).
ALTER TABLE stores ADD COLUMN IF NOT EXISTS vpn_check BOOLEAN NOT NULL DEFAULT false;
-- How buyers pay the advance to the shop's bKash/Nagad: 'send_money' (personal number, default) or 'payment' (merchant).
ALTER TABLE stores ADD COLUMN IF NOT EXISTS pay_mode TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS from_vpn BOOLEAN NOT NULL DEFAULT false;

-- Facebook Conversions API with the shop's own pixel (src/lib/fb-capi.ts) and the ad click behind each order (src/lib/ad-info.ts).
ALTER TABLE stores ADD COLUMN IF NOT EXISTS fb_pixel_id TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS fb_capi_token TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS fb_test_code TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS fb_capi_last_at TIMESTAMPTZ;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS fb_capi_error TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS ad_info JSONB;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS capi_sent_at TIMESTAMPTZ;
ALTER TABLE store_expenses ADD COLUMN IF NOT EXISTS campaign TEXT;

-- Buyer answers without a call: confirm/cancel link for new orders, and delivery-problem replies (src/lib/buyer-reply.ts).
ALTER TABLE stores ADD COLUMN IF NOT EXISTS confirm_sms BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS confirm_token TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS confirm_sms_at TIMESTAMPTZ;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS buyer_reply TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS buyer_reply_note TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS buyer_reply_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS leads_confirm_token_idx ON leads (confirm_token) WHERE confirm_token IS NOT NULL;

-- Returned parcels: did the shop get it back? 'received' or 'lost' (lost/damaged ones don't go back into stock).
ALTER TABLE leads ADD COLUMN IF NOT EXISTS return_state TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS return_state_at TIMESTAMPTZ;

-- Google Sheet link: a secret CSV address the shop pastes into =IMPORTDATA(). NULL = off.
ALTER TABLE stores ADD COLUMN IF NOT EXISTS sheet_token TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS stores_sheet_token_idx ON stores (sheet_token) WHERE sheet_token IS NOT NULL;

-- Which ad (utm/fbclid, _fbc/_fbp) brought a shop to SalesRescue itself, for our own ads report and Conversions API.
ALTER TABLE stores ADD COLUMN IF NOT EXISTS signup_ad JSONB;
CREATE INDEX IF NOT EXISTS stores_created_idx ON stores (created_at);

-- Stock unit: the shop's default (stores.stock_unit, empty = পিস) and an optional
-- different unit for one product (products.unit, empty = the shop's default).
ALTER TABLE stores ADD COLUMN IF NOT EXISTS stock_unit TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS unit TEXT;
-- Selling price and a photo (a landing_images id), so orders typed in the panel can pick the product.
ALTER TABLE products ADD COLUMN IF NOT EXISTS price NUMERIC(12,2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS image TEXT;

-- IP block: order-page, landing-page and checkout leads keep the buyer's IP (hashed, never the IP
-- itself). Blacklisting a lead can also block that IP; the IP part lasts 7 days, because many
-- mobile buyers share one carrier IP (src/lib/risk-engine.ts).
ALTER TABLE leads ADD COLUMN IF NOT EXISTS ip_hash TEXT;
ALTER TABLE blacklist ADD COLUMN IF NOT EXISTS ip_hash TEXT;
CREATE INDEX IF NOT EXISTS blacklist_store_ip_idx ON blacklist (store_id, ip_hash) WHERE ip_hash IS NOT NULL;
-- How far back an earlier order from the same number counts as a repeat order (minutes).
ALTER TABLE stores ADD COLUMN IF NOT EXISTS duplicate_window_minutes INT NOT NULL DEFAULT 30;

-- Steadfast return progress for a parcel that did not fully arrive (from /status_with_return_status_by_cid):
-- e.g. cancelled_return_rider_assigned, cancelled_return_received. Checked at most every few hours.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS courier_return_status TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS courier_return_at TIMESTAMPTZ;

-- When a lead first shows in the shop panel. An unfinished website checkout (source 'snippet') stays
-- hidden for 10 minutes so the shop isn't alerted while the buyer is still filling the form.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS shown_at TIMESTAMPTZ DEFAULT now();
CREATE INDEX IF NOT EXISTS leads_unshown_idx ON leads (created_at) WHERE shown_at IS NULL;

-- How many times the shop called this buyer ("ধরেনি · ২ বার"). Older leads count as 1 once they have a call status.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS call_tries INT NOT NULL DEFAULT 0;
