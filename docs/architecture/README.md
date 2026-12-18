# SalesRescue.com — Multi-tenant SaaS architecture

Status: design (Dec 2026). Companion files: [`schema.prisma`](./schema.prisma) (data model),
[`rls.sql`](./rls.sql) (row-level security, partial indexes, metering functions).

## 1. Goals and threat model

| Goal | How |
|---|---|
| A shop can never read or change another shop's data | `shop_id` on every tenant row → scoped query helpers → Postgres RLS as a backstop |
| A shop user can never reach the super-admin panel | Separate identity tables, sessions, cookies, DB role and URL tree. No shared "role" column to escalate |
| Stolen admin cookie is not enough | TOTP 2FA, `__Host-` cookie, SameSite=Strict, 30-min idle / 12-h absolute expiry, optional IP allowlist, step-up MFA for impersonation |
| Every privileged action is traceable | Append-only `audit_logs` (DB role cannot UPDATE/DELETE) |
| Payment status cannot be faked | Gateway callbacks are never trusted: always re-validated server-to-server; idempotent on `(provider, event_key)` |
| Public snippet cannot be abused from other sites | Publishable key is origin-locked to the shop's domains + per-key and per-IP rate limits |

## 2. The two panels

```
salesrescue.com/super-admin/*   SUPER_ADMIN (and read-mostly SUPPORT)   cookie: __Host-sr_admin
salesrescue.com/dashboard/*     SHOP_OWNER, SHOP_STAFF (permissions)    cookie: __Host-sr_session
salesrescue.com/api/v1/*        public ingest, publishable/secret API key
salesrescue.com/api/webhooks/*  gateways + Telegram, signature/secret verified
salesrescue.com/api/cron/*      Bearer CRON_SECRET only
```

### Super Admin (`/super-admin`)
- **Overview:** MRR (sum of active subscriptions' monthly price), active / trial / grace / expired / suspended counts, leads today / 30d, recovered revenue, pending payment reviews, failing webhooks.
- **Shops:** create shop + owner login, assign website domains, auto-generate publishable + secret keys and the JS snippet, suspend / activate, archive, soft delete, admin notes.
- **Plans & packages builder:** price, trial days, limits (`plan_limits`), feature flags (`plan_features`), public vs custom (one-shop) plans.
- **Overrides:** per-shop limit and feature overrides with expiry; manual "keep active until" (`subscriptions.override_until`); extend trial.
- **Login as Shop:** requires MFA within the last 15 min and a typed reason; creates a 30-min shop session marked with `impersonator_id`; default read-only, write mode is an explicit toggle; a red banner shows in the shop panel; billing, password and API-key actions are blocked; every request is audited.
- **Payments:** manual TrxID review queue (approve / reject with reason), gateway payments, refunds, invoices.
- **Coupons:** percent / fixed, duration in months, plan restriction, max redemptions, validity window.
- **Global fraud blacklist moderation:** shop reports → PENDING → APPROVED / REJECTED. Only approved numbers raise other shops' risk scores.
- **Announcement banner:** severity, target all / plans / shops, schedule, dismissible.
- **Webhook health:** per endpoint success rate (24 h), p95 latency, consecutive failures, auto-disabled list, Telegram integration failures, replay a delivery.
- **Audit log:** filter by shop, actor, action, date.

### Shop panel (`/dashboard`)
Existing tabs (overview, leads, risk check, blacklist, settings, snippet) plus:
- **Billing & Subscription:** current plan, status and days left, usage meters, upgrade / renew, pay by gateway (SSLCommerz / bKash / UddoktaPay) or manual bKash / Nagad TrxID, coupon field, invoice list with PDF download.
- **Leads:** call status (Pending / Callback / Confirmed / Fake) with notes timeline and callback reminder; archive / restore; soft delete (owner or `LEADS_DELETE`).
- **Team:** invite staff, pick permissions, disable, seat meter.
- **Integrations:** Telegram bot (token + chat id, test button, event checkboxes), outbound webhooks (URL, events, secret, delivery log), domains & API keys.

## 3. Roles and permissions

```ts
// src/server/auth/permissions.ts
export type ShopPermission =
  | "LEADS_VIEW" | "LEADS_EDIT" | "LEADS_EXPORT" | "LEADS_DELETE" | "CALL_NOTES" | "PHONE_UNMASKED"
  | "RISK_CHECK" | "BLACKLIST_MANAGE" | "SETTINGS_VIEW" | "SETTINGS_EDIT" | "INTEGRATIONS_MANAGE"
  | "API_KEYS_MANAGE" | "BILLING_VIEW" | "BILLING_MANAGE" | "STAFF_MANAGE";

export const STAFF_PRESETS = {
  caller:  ["LEADS_VIEW", "CALL_NOTES", "RISK_CHECK"],                        // phone masked
  manager: ["LEADS_VIEW", "LEADS_EDIT", "LEADS_EXPORT", "CALL_NOTES", "PHONE_UNMASKED",
            "RISK_CHECK", "BLACKLIST_MANAGE", "SETTINGS_VIEW"],
} satisfies Record<string, ShopPermission[]>;

/** Never grantable to staff, owner only. */
export const OWNER_ONLY: ShopPermission[] = ["BILLING_MANAGE", "STAFF_MANAGE", "API_KEYS_MANAGE"];

/** Blocked during impersonation even in write mode. */
export const IMPERSONATION_BLOCKED: ShopPermission[] = ["BILLING_MANAGE", "STAFF_MANAGE", "API_KEYS_MANAGE"];
```

## 4. Request protection: three layers

Next.js 16 renamed middleware to **`proxy.ts`** (Node.js runtime). The framework docs are explicit
that Proxy is an optimistic gate only; authorisation must be re-checked where data is read or
written. So:

1. **`src/proxy.ts`** — cheap, no DB: redirect when the right cookie is absent, block cross-site
   mutating requests, add security headers, keep `/super-admin` out of search engines.
2. **Guards in every layout, page, route handler and server action** — `requireSuperAdmin()` /
   `requireShop(permission)` hit the DB, check expiry, status, 2FA, permission, impersonation rules.
3. **Postgres RLS** — tenant queries run with `app.shop_id` set; a missing `WHERE shop_id` still
   returns nothing from other shops.

### 4.1 `src/proxy.ts`

```ts
import { NextResponse, type NextRequest } from "next/server";

const ADMIN_COOKIE = "__Host-sr_admin";
const SHOP_COOKIE = "__Host-sr_session";
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const ADMIN_IP_ALLOWLIST = (process.env.ADMIN_IP_ALLOWLIST ?? "").split(",").filter(Boolean);

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isAdminArea = pathname.startsWith("/super-admin") || pathname.startsWith("/api/super-admin");
  const isShopArea = pathname.startsWith("/dashboard") || pathname.startsWith("/api/dashboard");

  // 1. CSRF: cookie-authenticated mutations must come from our own origin.
  //    (/api/v1 uses API keys, /api/webhooks verify signatures, /api/cron uses a bearer secret.)
  if ((isAdminArea || isShopArea) && MUTATING.has(req.method)) {
    const origin = req.headers.get("origin");
    if (!origin || new URL(origin).host !== req.nextUrl.host) {
      return NextResponse.json({ error: "bad_origin" }, { status: 403 });
    }
  }

  // 2. Super admin area: optional IP allowlist, then cookie presence.
  if (isAdminArea) {
    if (ADMIN_IP_ALLOWLIST.length) {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
      // Unknown IPs get a plain 404 so the panel's existence is not revealed.
      if (!ADMIN_IP_ALLOWLIST.includes(ip)) return new NextResponse(null, { status: 404 });
    }
    const isLogin = pathname === "/super-admin/login" || pathname === "/api/super-admin/auth/login";
    if (!isLogin && !req.cookies.has(ADMIN_COOKIE)) {
      return pathname.startsWith("/api/")
        ? NextResponse.json({ error: "unauthorized" }, { status: 401 })
        : NextResponse.redirect(new URL("/super-admin/login", req.url));
    }
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    res.headers.set("Cache-Control", "no-store");
    return res;
  }

  // 3. Shop area: cookie presence only. A shop cookie never opens /super-admin and vice versa,
  //    because each area looks for its own cookie and its own session table.
  if (isShopArea && !req.cookies.has(SHOP_COOKIE)) {
    return pathname.startsWith("/api/")
      ? NextResponse.json({ error: "unauthorized" }, { status: 401 })
      : NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(pathname)}`, req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/super-admin/:path*", "/api/super-admin/:path*", "/dashboard/:path*", "/api/dashboard/:path*"],
};
```

### 4.2 Guards (`src/server/auth/guards.ts`)

```ts
import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { hashToken } from "./tokens";
import { adminDb, withTenant } from "../db";
import { audit } from "../audit";

export class HttpError extends Error { constructor(public status: number, public code: string) { super(code); } }

/** Super admin: valid session, not disabled, 2FA done, idle < 30 min. Cached per request. */
export const requireSuperAdmin = cache(async (opts?: { stepUp?: boolean; role?: "SUPER_ADMIN" }) => {
  const token = (await cookies()).get("__Host-sr_admin")?.value;
  if (!token) throw new HttpError(401, "unauthorized");
  const s = await adminDb.adminSession.findUnique({
    where: { tokenHash: hashToken("admin", token) }, include: { admin: true },
  });
  const now = Date.now();
  if (!s || s.expiresAt.getTime() < now || now - s.lastSeenAt.getTime() > 30 * 60_000) throw new HttpError(401, "expired");
  if (s.admin.disabledAt || !s.mfaAt) throw new HttpError(401, "mfa_required");
  if (opts?.role && s.admin.role !== opts.role) throw new HttpError(403, "forbidden");
  if (opts?.stepUp && now - s.mfaAt.getTime() > 15 * 60_000) throw new HttpError(403, "step_up_required");
  await adminDb.adminSession.update({ where: { id: s.id }, data: { lastSeenAt: new Date() } });
  return { adminId: s.admin.id, role: s.admin.role, sessionId: s.id };
});

export type ShopContext = {
  shopId: string;
  userId: string | null;          // null while impersonating
  role: "SHOP_OWNER" | "SHOP_STAFF";
  permissions: Set<ShopPermission>;
  impersonatorId: string | null;
  readOnly: boolean;
  access: "TRIAL" | "ACTIVE" | "GRACE" | "EXPIRED" | "SUSPENDED";
};

export const getShopContext = cache(async (): Promise<ShopContext> => {
  const token = (await cookies()).get("__Host-sr_session")?.value;
  if (!token) throw new HttpError(401, "unauthorized");
  const row = await loadSessionViaSecurityDefiner(hashToken("shop", token)); // auth_session_shop()
  if (!row) throw new HttpError(401, "expired");
  // ...load user (or synthesize owner-equivalent for impersonation), shop status, subscription
  return ctx;
});

/**
 * Use at the top of every shop page, route handler and server action.
 *   const ctx = await requireShop("LEADS_EDIT");
 *   const { needsServed: true } → 402 when EXPIRED/SUSPENDED (billing pages pass false).
 */
export async function requireShop(permission?: ShopPermission, opts: { write?: boolean; needsServed?: boolean } = {}) {
  const ctx = await getShopContext();
  if (ctx.access === "SUSPENDED" && opts.needsServed !== false) throw new HttpError(423, "suspended");
  if (opts.needsServed && ctx.access === "EXPIRED") throw new HttpError(402, "subscription_expired");
  if (permission && ctx.role !== "SHOP_OWNER" && !ctx.permissions.has(permission)) throw new HttpError(403, "forbidden");
  if (ctx.impersonatorId) {
    if (opts.write && ctx.readOnly) throw new HttpError(403, "impersonation_read_only");
    if (permission && IMPERSONATION_BLOCKED.includes(permission)) throw new HttpError(403, "impersonation_blocked");
    if (opts.write) await audit({ actorType: "IMPERSONATION", actorId: ctx.impersonatorId, shopId: ctx.shopId,
                                  action: `impersonation.${permission ?? "write"}`, ip: (await headers()).get("x-forwarded-for") });
  }
  return ctx;
}

/** Every tenant query goes through this: one transaction, app.shop_id set LOCAL → RLS applies. */
export function tenantDb<T>(ctx: ShopContext, fn: (tx: TenantTx) => Promise<T>) {
  return withTenant(ctx.shopId, fn);
}
```

Route handler example:

```ts
// src/app/api/dashboard/leads/[id]/call-status/route.ts
export async function POST(req: Request, { params }: RouteContext<"/api/dashboard/leads/[id]/call-status">) {
  const ctx = await requireShop("CALL_NOTES", { write: true, needsServed: true });
  const { id } = await params;
  const body = CallStatusSchema.parse(await req.json());   // zod: status ∈ enum, note ≤ 1000 chars
  return tenantDb(ctx, async (tx) => {
    const lead = await tx.lead.findFirst({ where: { id, shopId: ctx.shopId, deletedAt: null } });
    if (!lead) throw new HttpError(404, "not_found");       // never 403: do not confirm existence
    await tx.leadNote.create({ data: { shopId: ctx.shopId, leadId: id, authorId: ctx.userId,
                                       callStatus: body.status, body: body.note, callbackAt: body.callbackAt } });
    await tx.lead.update({ where: { id }, data: { callStatus: body.status, callbackAt: body.callbackAt ?? null } });
    return Response.json({ ok: true });
  });
}
```

### 4.3 Two database roles

| Connection | Role | Used by | RLS |
|---|---|---|---|
| `DATABASE_URL` | `app_rw` | shop panel, public ingest | enforced (`FORCE ROW LEVEL SECURITY`) |
| `DATABASE_URL_ADMIN` | `app_admin` (BYPASSRLS) | `/super-admin`, cron, webhooks | bypassed |

`src/server/db/admin.ts` starts with `import "server-only"` and is imported only from
`src/server/admin/**`, `app/super-admin/**`, `app/api/super-admin/**`, `app/api/cron/**`,
`app/api/webhooks/**`. An ESLint `no-restricted-imports` rule enforces this.

## 5. Public API: keys, domain whitelist, rate limits

- **Publishable key** `pk_live_<prefix><secret>` lives in the snippet. Server stores `prefix` and
  `sha256(API_KEY_PEPPER + key)`; lookup by prefix, constant-time compare of the hash.
- **Domain whitelist:** for publishable keys the request's `Origin` (fallback `Referer`) host must
  match a `shop_domains` hostname (and the key's `allowed_hosts` subset if set). `*.shop.com`
  matches subdomains only. Mismatch → 403, counted on the key for the super-admin health view.
  CORS response echoes only the matched origin, never `*`.
- **Secret key** `sk_live_...` for server-to-server (order completed, WooCommerce plugin). No
  origin check, never accepted from a browser (`Origin` present → reject).
- **Rate limits** (Postgres fixed window via `rate_limit_hit()`):

| Bucket | Limit |
|---|---|
| per publishable key | `api_keys.rate_limit_per_min` (default 120/min) |
| per IP on ingest | 30/min |
| per phone per shop | 10 lead updates/10 min (stops snippet loops) |
| shop login per IP | 10/15 min, then 1 h lock |
| super-admin login per IP | 5/15 min; every failure audited and Telegram-alerted |
| public fraud check (marketing site) | existing daily cap |

Responses carry `RateLimit-Limit`, `RateLimit-Remaining`, `Retry-After`. If traffic grows past
what Neon handles comfortably, swap the implementation behind `src/server/ratelimit` for
Upstash Redis without touching callers.

## 6. Plans, feature flags, usage limits

```ts
// src/server/flags/index.ts
export const FLAGS = {
  "sms.followup": "Two-step follow-up SMS",
  "checkout.monitor": "Checkout down alert",
  "loss.attribution": "Loss breakdown card",
  "telegram.alerts": "Telegram bot alerts",
  "webhooks.outbound": "Outbound webhooks",
  "staff.accounts": "Staff sub-accounts",
  "export.csv": "CSV export",
  "global.blacklist": "Use shared fraud blacklist",
} as const;
export type Flag = keyof typeof FLAGS;

/** override (unexpired) → plan feature → false */
export async function hasFeature(shopId: string, flag: Flag): Promise<boolean>;
export async function requireFeature(ctx: ShopContext, flag: Flag) {
  if (!(await hasFeature(ctx.shopId, flag))) throw new HttpError(402, `feature_not_in_plan:${flag}`);
}
```

Limits resolve the same way (override → plan → unlimited). Metered actions call
`usage_consume(shop, key, periodStart, limit)` in the same transaction as the action; `NULL`
back means the limit is reached → 402 with an upgrade prompt. Seat-type limits
(`STAFF_SEATS`, `API_KEYS`, `DOMAINS`) are checked with a `COUNT(*)` at create time.
Meters on the billing tab read `usage_counters` for the current period; alerts at 80 % and 100 %.

## 7. Billing

### 7.1 Subscription lifecycle (2-day grace)

```
TRIAL ──pay──▶ ACTIVE ──period_end──▶ GRACE (2 days, still served) ──grace_end──▶ EXPIRED
   │                ▲                     │                                        │
   └─trial_end──────┼──────────▶ EXPIRED  └──pay──▶ ACTIVE ◀──────────pay─────────┘
                    │
  SUSPENDED ◀──── super admin (any state) ────▶ back to computed state on activate
```

- **Served** = `TRIAL | ACTIVE | GRACE`, or `override_until > now()`.
- **EXPIRED**: snippet ingest still stores leads (no data loss) but SMS, risk scoring, alerts,
  follow-ups stop; dashboard read-only + billing works.
- **SUSPENDED**: same as EXPIRED plus all shop sessions revoked and API keys rejected.
- **Renewal maths:** `new_end = max(current_period_end, now()) + months` — paying early never loses days.

### 7.2 Cron: `/api/cron/billing` (hourly, Bearer `CRON_SECRET`)

```sql
-- ACTIVE → GRACE
UPDATE subscriptions s SET grace_ends_at = current_period_end + interval '2 days'
 FROM stores st WHERE st.id = s.shop_id AND st.status = 'ACTIVE'
   AND s.current_period_end <= now() AND (s.override_until IS NULL OR s.override_until <= now())
RETURNING s.shop_id;      -- then UPDATE stores SET status='GRACE', audit, notify
-- GRACE → EXPIRED  (grace_ends_at <= now()), TRIAL → EXPIRED (trial end), same pattern.
```

Reminders (Telegram + dashboard banner, de-duplicated by `last_reminder_at`): 5 days before,
1 day before, on expiry, on grace end. Invoices for the next period are issued 5 days before
`current_period_end`. Every transition writes an `audit_logs` row with `actor_type = SYSTEM`.

### 7.3 Payment flows

**Gateway (SSLCommerz / bKash tokenized checkout / UddoktaPay):**
1. Shop clicks *Pay* → `POST /api/dashboard/billing/checkout {planId, months, coupon, provider}`.
2. Server computes price + coupon, creates `invoices` (OPEN) and `payments` (INITIATED, random
   `idempotency_key`), calls the gateway's create-session API, returns the redirect URL.
3. Gateway redirects the browser back **and** sends a server IPN to `/api/webhooks/<provider>`.
4. Webhook handler: insert raw event into `payment_events` (unique `(provider, event_key)` →
   duplicates are no-ops) → **call the gateway's validation/query API** (SSLCommerz
   `validationserverAPI`, bKash `execute`/`query payment`, UddoktaPay `verify-payment`) → check
   amount, currency and our `tran_id` match → in one transaction: payment SUCCEEDED, invoice
   PAID, subscription extended, coupon redemption, audit, notify.
5. The browser return page only *displays* status by polling our DB; it never changes state.

**Manual bKash / Nagad TrxID:** shop submits TrxID + sender number + amount → `PENDING_REVIEW`
(max 3 pending per shop, duplicate TrxID blocked by the partial unique index) → super admin
approves (same step-4 transaction) or rejects with a reason. Super admin gets a Telegram ping.

Gateway adapters share one interface so adding a provider is one file:

```ts
interface PaymentGateway {
  provider: PaymentProvider;
  createCheckout(p: { payment: Payment; invoice: Invoice; returnUrl: string; ipnUrl: string }): Promise<{ redirectUrl: string; providerRef?: string }>;
  verify(event: unknown): Promise<{ providerRef: string; ourRef: string; amountPaisa: number; ok: boolean; raw: unknown }>;
}
```

### 7.4 Coupons
Validated at checkout: active, inside window, plan allowed, `redeemed_count < max_redemptions`,
shop's own redemption count `< per_shop_limit`. The discount is frozen into the invoice. The
redemption row and `redeemed_count + 1` are written only when the payment succeeds, with
`UPDATE coupons SET redeemed_count = redeemed_count + 1 WHERE id = $1 AND (max_redemptions IS NULL OR redeemed_count < max_redemptions)`
so two shops cannot both take the last slot.

### 7.5 PDF invoices
`GET /api/dashboard/invoices/[id]/pdf` (owner or `BILLING_VIEW`) and the super-admin twin.
Rendered on demand from the immutable invoice row (no file storage), cached with
`Cache-Control: private, max-age=31536000, immutable` keyed on invoice id. Use `@react-pdf/renderer`
with an embedded Bangla font (Noto Sans Bengali / Hind Siliguri) registered via `Font.register`;
check conjunct shaping on real invoices before launch. Fallback if shaping is poor: an HTML
invoice page with print CSS (`/dashboard/invoices/[id]/print`) — the browser's "Save as PDF"
handles Bangla perfectly.

## 8. Leads: call status, soft delete, archive

- `call_status`: `PENDING → CALLBACK | CONFIRMED | FAKE`. Each change inserts a `lead_notes` row
  (status, note, optional callback time, author). The leads list filters by call status and shows
  a "callbacks due today" chip. Marking **FAKE** offers "add to my blacklist" and "report to global list".
- **Archive** (`archived_at`): hidden from default list, restorable, still counted in reports.
- **Soft delete** (`deleted_at`): gone for the shop, kept 30 days for audit/dispute, then a weekly
  cron hard-deletes `WHERE deleted_at < now() - interval '30 days'`. Shops themselves: soft delete
  → 90-day retention → hard delete by super admin only.
- All hot paths use the partial indexes in `rls.sql` (`(shop_id, created_at DESC) WHERE deleted_at IS NULL`, etc.).
- Staff without `PHONE_UNMASKED` get `017****678` from the API (masking is server-side, not CSS).

## 9. Telegram per shop and webhook health

- Shop enters bot token + chat id → *Test* sends a message → saved encrypted. Events chosen by
  checkbox. We call `setWebhook` with `secret_token`; inbound updates to
  `/api/webhooks/telegram/[shopId]` must carry the matching `X-Telegram-Bot-Api-Secret-Token`
  (lets the shop reply `/today` for a summary later).
- Every outbound call (Telegram or shop webhook) records status, latency and error.
  Outbound webhooks: HMAC-SHA256 signature header `X-SalesRescue-Signature: t=<ts>,v1=<hex>`,
  retries with backoff 1 m / 5 m / 30 m / 2 h / 12 h, auto-disable after 20 consecutive failures
  with an email/Telegram notice to the shop.
- URLs are validated against private/loopback/link-local ranges at save **and** at send time
  (DNS rebinding), redirects not followed.
- **Super-admin health page:** endpoints sorted by consecutive failures, 24 h success rate,
  p95 latency, last error, "replay" and "re-enable" buttons; Telegram integrations with
  `failure_count > 0`.

## 10. Audit log

`audit(actorType, actorId, shopId?, action, target?, changes?)` is called for: logins (success
and failure), impersonation start/stop and every write during it, shop create/suspend/activate/
archive/delete, plan and coupon changes, overrides, payment approve/reject/refund, API key create/
revoke, domain changes, staff invite/permission change/disable, blacklist moderation, lead delete
and export. `changes` stores before/after for plain fields; secrets are replaced by `"[redacted]"`.

## 11. Secrets

| Secret | Storage |
|---|---|
| Passwords | scrypt (N=2^15) `scrypt$salt$hash` (current format, keep) |
| Session tokens | 32 random bytes in cookie, `sha256(SESSION_SECRET + scope + token)` in DB |
| API keys | shown once, `sha256(API_KEY_PEPPER + key)` stored |
| SMS / courier keys, Telegram tokens, webhook secrets, TOTP seeds | AES-256-GCM, `DATA_ENCRYPTION_KEY` (32 bytes), `v1:<iv>:<tag>:<ct>`; key version prefix allows rotation |

New env vars: `DATABASE_URL_ADMIN`, `DATA_ENCRYPTION_KEY`, `API_KEY_PEPPER`, `ADMIN_IP_ALLOWLIST`
(optional), gateway credentials (`SSLCOMMERZ_STORE_ID/PASSWORD`, `BKASH_APP_KEY/SECRET/USERNAME/PASSWORD`,
`UDDOKTAPAY_API_KEY`), `ADMIN_TELEGRAM_BOT_TOKEN/CHAT_ID`.

## 12. Folder structure

```
src/
├─ proxy.ts                               # coarse gate (section 4.1)
├─ app/
│  ├─ (marketing)/                        # /, /blog, /fraud-check, /login, /signup …
│  ├─ super-admin/
│  │  ├─ login/page.tsx                   # email + password → TOTP step
│  │  └─ (panel)/
│  │     ├─ layout.tsx                    # await requireSuperAdmin(); sidebar; noindex
│  │     ├─ page.tsx                      # overview: MRR, shops, leads
│  │     ├─ shops/page.tsx  shops/[id]/page.tsx   # tabs: profile, domains & keys, subscription, overrides, users, audit
│  │     ├─ plans/  coupons/  payments/  invoices/
│  │     ├─ blacklist/  announcements/  webhooks/  audit/  settings/
│  ├─ dashboard/
│  │  ├─ layout.tsx                       # await requireShop(); impersonation + announcement + billing banners
│  │  ├─ page.tsx  leads/  risk/  blacklist/  settings/  snippet/
│  │  ├─ billing/page.tsx  billing/return/page.tsx  invoices/[id]/print/page.tsx
│  │  ├─ team/  integrations/
│  └─ api/
│     ├─ super-admin/                     # auth/{login,totp,logout}, shops/**, plans/**, coupons/**,
│     │                                   # payments/**, blacklist/**, announcements/**, webhooks/**, audit, impersonate
│     ├─ dashboard/                       # leads/**, billing/{checkout,manual}, invoices/[id]/pdf,
│     │                                   # team/**, integrations/{telegram,webhooks}/**, keys/**, domains/**
│     ├─ v1/                              # public ingest: leads, orders/complete, risk-check (API key)
│     ├─ webhooks/{sslcommerz,bkash,uddoktapay}/route.ts  webhooks/telegram/[shopId]/route.ts
│     └─ cron/{billing,sms,followups,checkout-monitor,webhook-retry,reports,cleanup}/route.ts
├─ server/                                # "server-only" everywhere
│  ├─ auth/        guards.ts permissions.ts tokens.ts password.ts totp.ts sessions.ts impersonation.ts
│  ├─ db/          tenant.ts (app_rw + withTenant)  admin.ts (app_admin)  prisma.ts
│  ├─ tenancy/     shops.ts domains.ts api-keys.ts snippet.ts
│  ├─ billing/     subscriptions.ts lifecycle.ts pricing.ts coupons.ts invoices.ts pdf.tsx
│  ├─ gateways/    types.ts sslcommerz.ts bkash.ts uddoktapay.ts manual.ts
│  ├─ usage/       meter.ts limits.ts
│  ├─ flags/       index.ts
│  ├─ leads/       ingest.ts call-status.ts archive.ts risk.ts
│  ├─ notify/      telegram.ts webhooks.ts sms.ts
│  ├─ ratelimit/   index.ts
│  ├─ audit/       index.ts
│  ├─ crypto/      aes.ts
│  └─ admin/       overview.ts shops.ts moderation.ts health.ts
├─ components/{marketing,dashboard,super-admin,ui}/
└─ lib/                                   # client-safe helpers only (formatting, i18n, types)
prisma/
├─ schema.prisma
├─ migrations/
└─ sql/rls.sql                            # applied after migrate (section: rls.sql)
```

## 13. Migration from today's code

The current app (raw SQL on `@neondatabase/serverless`) already has most tables. Plan:

1. **Adopt Prisma for schema + migrations first** (`prisma db pull` → reconcile with
   `schema.prisma` → baseline migration). Runtime queries can move to Prisma
   (`@prisma/adapter-neon`) module by module; raw SQL keeps working meanwhile.
2. `stores.email/password_hash` → move into `shop_users` as the SHOP_OWNER row; sessions gain `shop_user_id`.
3. `stores.paid_until/plan_id` → `subscriptions` rows; existing shops get a TRIAL or ACTIVE period.
4. `stores.api_key` (plaintext) → `api_keys` hashed; old key keeps working until the shop
   regenerates (looked up once, then migrated), snippet shows the new `pk_live_` key.
5. Encrypt `sms_api_key`, `courier_api_key`, `telegram_bot_token` into `*_enc`.
6. Rename `/admin` → `/super-admin`; grace 3 → 2 days; add TOTP before first production login.
7. Enable RLS last, after every tenant query runs through `withTenant` (turn on per table,
   watch logs for empty-result surprises).

## 14. Build order

| Phase | Scope |
|---|---|
| A | Super admin hardening (rename, TOTP, audit log), shop users + staff permissions, subscriptions with 2-day grace + cron, manual TrxID (exists), usage meters |
| B | API keys hashed + domain whitelist + rate limits, lead call status + notes, archive/soft delete, feature flags |
| C | Gateways (start with one: UddoktaPay or SSLCommerz, depending on which merchant account opens first), coupons, PDF invoices |
| D | Telegram per shop (exists, extend), outbound webhooks + health page, global blacklist moderation, announcements, RLS on |
