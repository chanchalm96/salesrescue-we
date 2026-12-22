import { code128Svg } from "./shared/code128";

export type LabelLead = {
  id: string;
  customerName: string | null;
  phone: string | null;
  address: string | null;
  district: string | null;
  product: string | null;
  cod: number;
  consignmentId: string | null;
  trackingCode: string | null;
  createdAt: string;
};
export type LabelSize = "a4" | "sticker";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const taka = (n: number) => `৳${Math.round(n).toLocaleString("en-IN")}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric" });

function label(lead: LabelLead, store: { name: string; phone: string | null }, compact: boolean): string {
  const code = lead.consignmentId ?? lead.trackingCode;
  const svg = code ? code128Svg(code, { height: compact ? 44 : 40 }) : null;
  const address = (lead.address ?? "") + (lead.district && !(lead.address ?? "").includes(lead.district) ? `, ${lead.district}` : "");
  return `<div class="label${compact ? " compact" : ""}">
  <div class="top">
    <div class="from"><p class="cap">প্রেরক · From</p><p class="store">${esc(store.name)}</p>${store.phone ? `<p>${esc(store.phone)}</p>` : ""}</div>
    <div class="cod"><p class="cap">ক্যাশ অন ডেলিভারি</p><p class="amount">${taka(lead.cod)}</p></div>
  </div>
  <div class="to">
    <p class="cap">প্রাপক · To</p>
    <p class="name">${esc(lead.customerName || "Customer")}</p>
    <p class="name">${esc(lead.phone ?? "")}</p>
    <p class="addr">${esc(address)}</p>
    ${lead.product ? `<p class="product">পণ্য: ${esc(lead.product)}</p>` : ""}
  </div>
  <div class="bottom">
    ${svg ? `<div class="bar">${svg}</div>` : ""}
    <div class="meta"><span>${lead.consignmentId ? `CID ${esc(lead.consignmentId)}` : "কুরিয়ারে বুক হয়নি"}</span><span>${esc(lead.trackingCode ?? "")}</span><span>${day(lead.createdAt)}</span></div>
  </div>
</div>`;
}

/** The same label sheet as the web panel's /dashboard/labels, as one HTML page. */
export function labelsHtml(leads: LabelLead[], store: { name: string; phone: string | null }, size: LabelSize): string {
  const sticker = size === "sticker";
  const page = sticker ? "@page { size: 4in 3in; margin: 0; }" : "@page { size: A4; margin: 8mm; }";
  const body = sticker
    ? leads.map((l) => `<div class="sticker">${label(l, store, true)}</div>`).join("")
    : `<div class="grid">${leads.map((l) => `<div class="cell">${label(l, store, false)}</div>`).join("")}</div>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
${page}
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: "Noto Sans Bengali", sans-serif; color: #000; }
p { overflow: hidden; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3mm; }
.cell { height: 68mm; overflow: hidden; border: 1px dashed rgba(0,0,0,.4); border-radius: 4px; break-inside: avoid; }
.sticker { width: 4in; height: 3in; overflow: hidden; page-break-after: always; }
.label { display: flex; flex-direction: column; height: 100%; padding: 10px; font-size: 11px; line-height: 1.35; }
.label.compact { padding: 12px; }
.top { display: flex; justify-content: space-between; gap: 8px; border-bottom: 1px solid #000; padding-bottom: 4px; }
.from { min-width: 0; }
.cap { font-size: 9px; text-transform: uppercase; letter-spacing: .04em; color: rgba(0,0,0,.6); }
.store { font-size: 12px; font-weight: 700; white-space: nowrap; text-overflow: ellipsis; }
.cod { text-align: right; flex-shrink: 0; }
.amount { font-size: 20px; font-weight: 800; line-height: 1; }
.to { flex: 1; min-height: 0; margin-top: 4px; }
.name { font-size: 13px; font-weight: 700; white-space: nowrap; text-overflow: ellipsis; }
.addr { max-height: 4.2em; }
.product { margin-top: 2px; font-size: 10px; color: rgba(0,0,0,.7); white-space: nowrap; text-overflow: ellipsis; }
.bottom { margin-top: 4px; border-top: 1px solid #000; padding-top: 4px; }
.bar { height: 40px; } .bar svg { width: 100%; height: 100%; }
.meta { display: flex; justify-content: space-between; gap: 8px; margin-top: 2px; font-size: 10px; }
</style></head><body>${body}</body></html>`;
}

