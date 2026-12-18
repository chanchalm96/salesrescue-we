-- SalesRescue.com — things Prisma cannot express: partial indexes, RLS, append-only audit,
-- UNLOGGED rate-limit table, invoice number sequence. Run after `prisma migrate deploy`.
-- Every statement is idempotent so this file can be re-run.

-- ───────────── Roles ─────────────
-- app_rw   : the role the Next.js app connects as (DATABASE_URL). Subject to RLS.
-- app_admin: used only by super-admin handlers and cron (DATABASE_URL_ADMIN). BYPASSRLS.
-- The migration owner keeps DDL rights; neither app role can ALTER/DROP.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_rw') THEN CREATE ROLE app_rw LOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_admin') THEN CREATE ROLE app_admin LOGIN BYPASSRLS; END IF;
END $$;

GRANT USAGE ON SCHEMA public TO app_rw, app_admin;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_rw, app_admin;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_rw, app_admin;

-- Platform tables are never reachable from the tenant role.
REVOKE ALL ON admin_users, admin_sessions, platform_settings, coupons, payment_events,
              announcements, global_blacklist FROM app_rw;
GRANT SELECT ON announcements, global_blacklist, plans, plan_limits, plan_features TO app_rw;

-- ───────────── Append-only audit log ─────────────
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM app_rw, app_admin;
GRANT INSERT, SELECT ON audit_logs TO app_rw, app_admin;

-- ───────────── Row-level security (backstop, not the primary check) ─────────────
-- The app runs each tenant request inside a transaction that starts with:
--   SELECT set_config('app.shop_id', $1, true);   -- true = LOCAL to the transaction
-- If a query forgets "WHERE shop_id = $1", RLS still hides other shops' rows.
-- current_setting(..., true) returns NULL when unset, so a missing context returns zero rows.
CREATE OR REPLACE FUNCTION app_shop_id() RETURNS uuid
  LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.shop_id', true), '')::uuid $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'shop_users','sessions','shop_domains','api_keys','subscriptions','shop_limit_overrides',
    'shop_feature_overrides','usage_counters','invoices','payments','coupon_redemptions',
    'leads','lead_notes','blacklist','telegram_integrations','webhook_endpoints',
    'webhook_deliveries','audit_logs','announcement_dismissals'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
  END LOOP;
END $$;

-- Tables with a shop_id column.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'shop_users','sessions','shop_domains','api_keys','subscriptions','shop_limit_overrides',
    'shop_feature_overrides','usage_counters','invoices','payments','coupon_redemptions',
    'leads','lead_notes','blacklist','telegram_integrations','webhook_endpoints',
    'webhook_deliveries','audit_logs'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I TO app_rw USING (shop_id = app_shop_id()) WITH CHECK (shop_id = app_shop_id())', t);
  END LOOP;
END $$;

CREATE POLICY tenant_isolation ON announcement_dismissals TO app_rw
  USING (shop_user_id IN (SELECT id FROM shop_users WHERE shop_id = app_shop_id()))
  WITH CHECK (shop_user_id IN (SELECT id FROM shop_users WHERE shop_id = app_shop_id()));

-- The stores table itself: a tenant sees only its own row and cannot change billing columns.
ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE stores FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON stores;
CREATE POLICY tenant_isolation ON stores TO app_rw
  USING (id = app_shop_id()) WITH CHECK (id = app_shop_id());
REVOKE UPDATE (status, admin_note, created_by_id, deleted_at) ON stores FROM app_rw;

-- Pre-auth lookups (login by email, session by token hash, API key by prefix) cannot know the
-- shop yet. They go through SECURITY DEFINER functions that return only the matching row.
CREATE OR REPLACE FUNCTION auth_session_shop(p_token_hash text)
  RETURNS TABLE (session_id uuid, shop_id uuid, shop_user_id uuid, impersonator_id uuid, read_only boolean)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT id, shop_id, shop_user_id, impersonator_id, read_only
      FROM sessions WHERE token_hash = p_token_hash AND expires_at > now()
  $$;
CREATE OR REPLACE FUNCTION auth_shop_user_by_email(p_email text)
  RETURNS TABLE (id uuid, shop_id uuid, password_hash text, disabled boolean)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT id, shop_id, password_hash, (disabled_at IS NOT NULL OR deleted_at IS NOT NULL)
      FROM shop_users WHERE email = lower(p_email)
  $$;
CREATE OR REPLACE FUNCTION auth_api_key(p_prefix text)
  RETURNS TABLE (id uuid, shop_id uuid, kind text, key_hash text, allowed_hosts text[], rate_limit_per_min int)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT id, shop_id, kind, key_hash, allowed_hosts, rate_limit_per_min
      FROM api_keys WHERE prefix = p_prefix AND revoked_at IS NULL
  $$;
REVOKE ALL ON FUNCTION auth_session_shop(text), auth_shop_user_by_email(text), auth_api_key(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_session_shop(text), auth_shop_user_by_email(text), auth_api_key(text) TO app_rw;

-- ───────────── Partial indexes (soft delete aware) ─────────────
-- The dashboard always filters deleted_at IS NULL; these keep that path small and fast.
CREATE INDEX IF NOT EXISTS leads_live_shop_created_idx
  ON leads (shop_id, created_at DESC) WHERE deleted_at IS NULL AND archived_at IS NULL;
CREATE INDEX IF NOT EXISTS leads_live_shop_phone_idx
  ON leads (shop_id, phone_normalized) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS leads_live_phone_created_idx
  ON leads (phone_normalized, created_at DESC) WHERE deleted_at IS NULL AND phone_normalized IS NOT NULL;
CREATE INDEX IF NOT EXISTS leads_live_shop_call_idx
  ON leads (shop_id, call_status, callback_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS leads_archived_shop_idx
  ON leads (shop_id, archived_at DESC) WHERE archived_at IS NOT NULL AND deleted_at IS NULL;
-- SMS worker: only rows it can still act on.
CREATE INDEX IF NOT EXISTS leads_sms_due_idx
  ON leads (created_at) WHERE sms_status = 'pending' AND status = 'incomplete' AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS stores_live_status_idx ON stores (status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS shop_users_live_shop_idx ON shop_users (shop_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS blacklist_live_shop_phone_uq
  ON blacklist (shop_id, phone_normalized) WHERE deleted_at IS NULL;

-- One pending manual TrxID per (method, trx id); rejected ones can be resubmitted.
CREATE UNIQUE INDEX IF NOT EXISTS payments_manual_trx_uq
  ON payments (provider, upper(trx_id)) WHERE trx_id IS NOT NULL AND status <> 'REJECTED';
CREATE INDEX IF NOT EXISTS payments_review_queue_idx
  ON payments (created_at) WHERE status = 'PENDING_REVIEW';

CREATE INDEX IF NOT EXISTS webhook_deliveries_retry_idx
  ON webhook_deliveries (next_retry_at) WHERE status IN ('PENDING','FAILED');
CREATE INDEX IF NOT EXISTS subscriptions_expiry_idx
  ON subscriptions (current_period_end) WHERE override_until IS NULL;

-- ───────────── Rate-limit table: UNLOGGED (no WAL, wiped on crash — acceptable) ─────────────
ALTER TABLE rate_limit_windows SET UNLOGGED;
-- Atomic hit: returns the new count; caller rejects when it exceeds the limit.
CREATE OR REPLACE FUNCTION rate_limit_hit(p_bucket text, p_window_seconds int)
  RETURNS int LANGUAGE sql AS $$
    INSERT INTO rate_limit_windows (bucket, window_start, count)
    VALUES (p_bucket, to_timestamp(floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds), 1)
    ON CONFLICT (bucket, window_start) DO UPDATE SET count = rate_limit_windows.count + 1
    RETURNING count
  $$;
-- Cleanup (hourly cron): DELETE FROM rate_limit_windows WHERE window_start < now() - interval '1 day';

-- ───────────── Usage metering: atomic, limit-aware increment ─────────────
-- Returns the new count, or NULL when the limit is already reached (caller returns 402/429).
CREATE OR REPLACE FUNCTION usage_consume(p_shop uuid, p_key "LimitKey", p_period date, p_limit int, p_n int DEFAULT 1)
  RETURNS int LANGUAGE sql AS $$
    INSERT INTO usage_counters (shop_id, key, period_start, count, updated_at)
    VALUES (p_shop, p_key, p_period, 0, now())
    ON CONFLICT DO NOTHING;
    UPDATE usage_counters SET count = count + p_n, updated_at = now()
     WHERE shop_id = p_shop AND key = p_key AND period_start = p_period
       AND (p_limit IS NULL OR count + p_n <= p_limit)
    RETURNING count;
  $$;

-- ───────────── Invoice numbers: SR-2026-000123 ─────────────
CREATE SEQUENCE IF NOT EXISTS invoice_number_seq;
CREATE OR REPLACE FUNCTION next_invoice_number() RETURNS text LANGUAGE sql AS $$
  SELECT 'SR-' || to_char(now() AT TIME ZONE 'Asia/Dhaka', 'YYYY') || '-' ||
         lpad(nextval('invoice_number_seq')::text, 6, '0')
$$;

-- ───────────── Invoices are immutable once issued ─────────────
CREATE OR REPLACE FUNCTION invoices_freeze() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'DRAFT' AND (
       NEW.total_paisa <> OLD.total_paisa OR NEW.lines <> OLD.lines OR
       NEW.number <> OLD.number OR NEW.bill_to <> OLD.bill_to) THEN
    RAISE EXCEPTION 'invoice % is issued and cannot be changed; void it and issue a new one', OLD.number;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS invoices_freeze_trg ON invoices;
CREATE TRIGGER invoices_freeze_trg BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION invoices_freeze();
