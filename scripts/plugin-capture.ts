// Writes the WordPress plugin's bundled capture script from the same source as the /api/snippet one.
// WordPress.org asks plugins to ship their JavaScript instead of loading it from another server.
import { writeFileSync, mkdirSync } from "node:fs";
import { buildSnippet } from "../src/lib/snippet";

const marker = `var cfg = ${JSON.stringify({ origin: "__ORIGIN__", apiKey: "__KEY__" })};`;
const source = buildSnippet("__ORIGIN__", "__KEY__");
if (!source.includes(marker)) throw new Error("snippet config line not found");
// The plugin never puts the API key in the page: the browser sends the checkout to the shop's own
// site (admin-ajax, with a nonce), and the plugin relays it to SalesRescue from the server.
function swap(text: string, from: string, to: string): string {
  if (!text.includes(from)) throw new Error(`snippet text not found: ${from.slice(0, 60)}`);
  return text.replace(from, to);
}
let body = swap(source, marker, "var cfg = window.SalesRescueConfig || {};\n  if (!cfg.endpoint || !cfg.nonce) return;");
body = swap(body, `      apiKey: cfg.apiKey,\n      source: "snippet",\n`, "");
body = swap(
  body,
  `      cartValue: cartTotal(),\n      items: window.SalesRescue && window.SalesRescue.items ? window.SalesRescue.items : undefined,\n      shipping: window.SalesRescue && Number(window.SalesRescue.shipping) > 0 ? Number(window.SalesRescue.shipping) : 0\n`,
  `      cartValue: cartTotal()\n`,
);
const sendStart = body.indexOf(`    var json = JSON.stringify(body);`);
const sendEnd = body.indexOf(`}).catch(function () {});`, sendStart);
if (sendStart < 0 || sendEnd < 0) throw new Error("snippet send block not found");
body =
  body.slice(0, sendStart) +
  `    var form = new FormData();
    form.append("action", "salesrescue_capture");
    form.append("nonce", cfg.nonce);
    for (var k in body) if (Object.prototype.hasOwnProperty.call(body, k)) form.append(k, String(body[k]));
    if (beacon && navigator.sendBeacon) {
      try { if (navigator.sendBeacon(cfg.endpoint, form)) return; } catch (e) {}
    }
    fetch(cfg.endpoint, { method: "POST", credentials: "same-origin", body: form, keepalive: true }).catch(function () {});` +
  body.slice(sendEnd + `}).catch(function () {});`.length);
mkdirSync("plugin/salesrescue-for-woocommerce/assets", { recursive: true });
writeFileSync(
  "plugin/salesrescue-for-woocommerce/assets/capture.js",
  `/* SalesRescue for WooCommerce: sends the checkout's phone, name and address to this site, which passes them on to SalesRescue (the API key stays on the server) so an abandoned checkout can be followed up. */\n${body}\n`,
);
console.log("wrote assets/capture.js");
