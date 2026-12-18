# SalesRescue.com

Bangla landing page and in-browser demo for SalesRescue, a sales-recovery and COD return-protection product for Bangladeshi online businesses (WooCommerce, Shopify, custom websites, and Facebook pages).

The demo runs on sample data in the visitor's browser. Requests are not sent to a server.

## Scripts

- `npm run dev` — local development
- `npm run build` — production build
- `npm run start` — serve the production build
- `npm run lint` — ESLint

## Extending

Sample leads, copy, and the weekly report live in `src/lib/content.ts`. Courier simulation lives in `src/lib/risk.ts`. Replace `profileForPhone` with a server lookup when a courier API exists. Do not commit real customer rows here.
