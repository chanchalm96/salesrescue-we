// Writes the WordPress plugin's bundled capture script from the same source as the /api/snippet one.
// WordPress.org asks plugins to ship their JavaScript instead of loading it from another server.
import { writeFileSync, mkdirSync } from "node:fs";
import { buildSnippet } from "../src/lib/snippet";

const marker = `var cfg = ${JSON.stringify({ origin: "__ORIGIN__", apiKey: "__KEY__" })};`;
const source = buildSnippet("__ORIGIN__", "__KEY__");
if (!source.includes(marker)) throw new Error("snippet config line not found");
const body = source.replace(marker, "var cfg = window.SalesRescueConfig || {};\n  if (!cfg.origin || !cfg.apiKey) return;");
mkdirSync("plugin/salesrescue-for-woocommerce/assets", { recursive: true });
writeFileSync(
  "plugin/salesrescue-for-woocommerce/assets/capture.js",
  `/* SalesRescue for WooCommerce: sends the checkout's phone, name, address and cart to SalesRescue so an abandoned checkout can be followed up. */\n${body}\n`,
);
console.log("wrote assets/capture.js");
