@AGENTS.md

# SalesRescue — notes for Claude

SalesRescue (https://salesrescue.com) is a Bangla-first SaaS for Bangladeshi e-commerce and
F-commerce (Facebook page) sellers: abandoned-order recovery by SMS, COD fraud / delivery-ratio
checks, courier booking, and COD money tracking. Customers are small shop owners, many on phones.

## How to work with the owner

- **Always reply in Bangla script**, even when the owner writes in Banglish or English.
- Keep everything **user-friendly**: shop owners and their buyers must never be annoyed.
  Prefer fewer steps, plain Bangla copy, safe defaults, and new options switched **off** by default.
- Get an explicit OK ("daw" / "koro") before pushing to `main` or changing the production DB.
- Report honestly what was tested and what was not (e.g. "not tried on a real Steadfast account").

## Stack and layout

- Next.js 16 (App Router, Turbopack, `await connection()`), React 19, Tailwind v4, lucide-react.
  Read `AGENTS.md`: this Next.js differs from older versions.
- Postgres on Neon, raw SQL via `getSql().query(sql, params)` (`src/lib/db.ts`). No ORM.
- Schema: `db/schema.sql` (idempotent `CREATE ... IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`),
  applied with `npm run db:schema` against the DB in `.env.local` (a Neon **test** branch).
- Hosting: Hostinger Node.js, **auto-deploys from `main`** (about 1–3 minutes). Env vars are set
  by the owner in hPanel; never replace them through the API. Polling the live site too often
  returns 429.
- `src/lib/` — business logic (leads, stores, risk-engine, cod-decision, sms, courier-booking,
  steadfast, money, labels, order-otp, messenger, telegram, billing, push, mailer, ...).
- `src/app/api/dashboard/*` — shop panel APIs (`requireStore()`); `src/app/api/public/*` — order
  page and risk check; `src/app/api/plugin/*` — WooCommerce plugin; `src/app/api/webhooks/*`.
- `src/components/dashboard/*` — shop panel UI. Copy is bilingual through `useI18n().tr(bn, en)`;
  English for server error strings goes in the `errorEn` map in `src/components/dashboard/copy.ts`.
- Public site uses `useT()` from `src/lib/site-prefs.ts`; dark theme is keyed on
  `html[data-site-theme]`.
- `plugin/salesrescue-for-woocommerce/` — WooCommerce plugin 2.x, live on wordpress.org
  (slug `salesrescue-for-woocommerce`, SVN user `salesrescue`; banner, icon and screenshots in
  `plugin/wporg-assets/`). `plugin/salesrescue-woocommerce/` is the old 1.x plugin.
  Build zips with `npm run plugin:zip`. A new release: bump the version in the plugin header,
  `SRFW_VERSION` and readme "Stable tag", then copy to SVN `trunk/` and a new `tags/<version>/`.
- `android/` — Android TWA app (APK served from `/downloads`). Its keystore and keystore
  properties must never be committed or printed.

## Checks before committing

`npx tsc --noEmit`, `npm run lint` (one known warning in a generated plugin asset is fine),
`npm run build`. For UI changes, run the app locally and take screenshots with Playwright
(dashboard pages poll live data: wait for `load`, not `networkidle`).

## Rules that must not be broken

- Never commit secrets: `.env*` is gitignored; no API keys, passwords or tokens in code or commits.
- Never ask the owner to paste secrets (Steadfast keys, SMS keys, passwords) into chat.
- Production DB (Neon project `weathered-cloud-05856062`): additive DDL only
  (`ADD COLUMN IF NOT EXISTS`, new tables/indexes). Read-only SELECTs are fine. Destructive SQL
  only when the owner's own message asks for it and names the target.
- Keep the owner's personal details (NID, family names, personal email) out of the repo and out
  of requests to outside services.
- Don't discard work with `git checkout -- .` or similar mass resets.
- Each change on its own `claude/<topic>` branch, then fast-forward `main` after approval.

## What is done (as of Dec 2026)

- Recovery: abandoned checkout capture (plugin, Shopify webhooks, custom-site script, 1-page
  Facebook order link), Bangla SMS with 2-step follow-up, call tracking and callbacks,
  WhatsApp templates, campaigns (win-back / review, also via Messenger), past-customer import.
- Risk: BDCourier ratio check, store history, smart partial COD with bKash/Nagad TrxID,
  very-risky tier rules, blacklist, duplicate blocking, optional SMS-code (OTP) check for new or
  risky numbers on the order page.
- Courier: Steadfast, Pathao or Carrybee booking (single, bulk, optional auto-book on call confirm), delivery webhook,
  buyer parcel SMS + tracking page, delivery-problem SMS, printable labels with Code 128 barcode.
  Steadfast extras: call a rider (pickup request with saved thana/address), self-drop list,
  second phone number. Parcels booked in the courier's own app (e.g. Steadfast pick and drop)
  can be put on a lead by consignment ID ("আইডি বসান"); it is checked on the connected account.
- Money tab: COD due, payouts/undo, monthly real profit, dated ad/other expense entries
  (`store_expenses`), per-parcel courier charge and per-order supplier price
  (`leads.supplier_cost`, used instead of the product cost %).
- Android app (`mobile/`, Expo/React Native, APK on `/app`, version in `src/lib/app-release.ts`):
  home update banner (`/api/public/app-version`), phones report their version and older ones get
  one "update is out" notification per version (`sendUpdateNotices`, from 2.1.7), bell next to
  EN with new orders + parcel news (`/api/dashboard/live?limit=&parcels=1`). Notification taps
  open the order (tags `lead-`, `courier-`, `ndr-`). Build: `expo prebuild` then gradle
  `assembleRelease` with `SR_KEY_PROPS` and `SR_GOOGLE_SERVICES` pointing outside the repo;
  check the signing cert matches the previous APK before publishing.
- Landing pages (`landing_pages`, `landing_stats`, `landing_images`; tab "ল্যান্ডিং পেজ"; public `/p/<shop>/<page>`):
  12 ready designs in `src/components/landing/designs/` (khati food, nakshi clothing, volt gadgets, phol fruit,
  rup beauty, shekor herbal, bahar bags, subas attar, ghorowa kitchen, khushi kids, olonkar jewellery, nir bedsheets;
  shared section blocks in `blocks.tsx`, sample photos in `public/landing-samples/`), one shared
  `LandingContent` (`src/lib/landing/content.ts`), order form with risk check / OTP / advance / recovery
  (source `landing`, prices always from the page), several products per page, stock link, Facebook Pixel,
  views/orders per design and an optional two-design split. Starter text never includes reviews or timers.
  Shop's own domain (`landing_domains`, `src/lib/landing/domains.ts`): the shop points an A record to
  `HOSTINGER_SERVER_IP` (195.35.62.72); "check" parks the domain on salesrescue.com through the Hostinger API
  (`HOSTINGER_API_TOKEN`, else an email to support to park it in hPanel). `src/proxy.ts` rewrites any non-app host
  to `/d/<host>/...`, which shows only that shop's published pages.
- Messenger auto lead collection (Meta App Review approved and app published 2 Jan 2027), Telegram weekly
  report and alerts, email notifications, web push, Android app, super-admin billing and plans.
- Business details (trade license) shown in the footer and legal pages; Meta domain
  verification tag is in `src/app/layout.tsx`.

## Waiting / next

- Meta Business Verification: **Verified** (21 Dec 2026) as "Sales Rescue".
- Meta App Review: all Messenger permissions **approved**, app **published** (2 Jan 2027).
- Next: **Phase E**: AI sales assistant for Messenger and comments (needs an AI API key from
  the owner). WhatsApp inbox is still "শীঘ্রই" (soon).
- wordpress.org: plugin 2.3.0 is live (approved and uploaded 28 Dec 2026, with banner, icon and
  3 screenshots). Its checkout already has the SMS-code (OTP) step for risky numbers.
