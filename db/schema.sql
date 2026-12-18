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
