// Shared by the popup and the page badge: number reading and the result card.
const BN = "০১২৩৪৫৬৭৮৯";
function toLatin(s) { return String(s).replace(/[০-৯]/g, (d) => String(BN.indexOf(d))); }
function bnNum(n) { return String(n).replace(/[0-9]/g, (d) => BN[d]); }
/** 01XXXXXXXXX from any way a buyer writes it (+880, spaces, dashes, Bangla digits); null if not a BD mobile. */
function normalizePhone(raw) {
  let d = toLatin(raw).replace(/[^0-9]/g, "");
  if (d.startsWith("8800")) d = d.slice(3);
  else if (d.startsWith("880")) d = d.slice(2);
  else if (d.startsWith("80") && d.length === 12) d = d.slice(1);
  return /^01[3-9][0-9]{8}$/.test(d) ? d : null;
}
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }

const TONE = { good: "#059669", mixed: "#D97706", bad: "#DC2626", none: "#64748B" };

/** HTML for a check result (from /api/extension/check). */
function resultHtml(data) {
  const r = data.risk || {};
  const c = r.courier || {};
  const n = r.network;
  const verdict = r.codDecision === "blocked"
    ? ["bad", r.blacklisted ? "ব্লকলিস্টে আছে, অর্ডার নেবেন না" : "খুব ঝুঁকিপূর্ণ, অর্ডার নেবেন না"]
    : r.codDecision === "partial_cod"
      ? ["mixed", `আগে অগ্রিম নিন${r.advanceRequired ? ` (৳${bnNum(r.advanceRequired)})` : ""}`]
      : ["good", "নিশ্চিন্তে পাঠাতে পারেন"];
  let html = `<div class="sr-verdict" style="background:${TONE[verdict[0]]}">${esc(verdict[1])}</div>`;
  html += `<div class="sr-row"><b>কুরিয়ার রেশিও</b><span>${c.successRatio == null ? "রেকর্ড নেই" : bnNum(Math.round(c.successRatio)) + "%"}</span></div>`;
  if (c.totalOrders > 0) html += `<div class="sr-sub">মোট ${bnNum(c.totalOrders)} · ডেলিভারি ${bnNum(c.deliveredOrders)} · বাতিল ${bnNum(c.cancelledOrders)}</div>`;
  if (n) {
    const parts = [
      n.delivered ? `${bnNum(n.delivered)}টা ডেলিভারি` : "",
      n.returned ? `${bnNum(n.returned)}টা ফেরত` : "",
      n.fake ? `${bnNum(n.fake)} বার ফেক` : "",
      n.blockedBy ? `${bnNum(n.blockedBy)}টা দোকানের ব্লকলিস্টে` : "",
    ].filter(Boolean);
    html += `<div class="sr-row"><b>SalesRescue নেটওয়ার্ক</b><span style="color:${TONE[n.level] || TONE.none}">${n.ratio == null ? (parts.length ? "সাবধান" : "রেকর্ড নেই") : bnNum(n.ratio) + "%"}</span></div>`;
    if (parts.length) html += `<div class="sr-sub">${parts.join(" · ")}</div>`;
  }
  if (r.duplicateWarning) html += `<div class="sr-sub" style="color:#D97706">এই নম্বর থেকে সম্প্রতি আরেকটা অর্ডার এসেছে।</div>`;
  if (c.note) html += `<div class="sr-sub">${esc(c.note)}</div>`;
  return html;
}

const CARD_CSS = `
  .sr-verdict{color:#fff;font-weight:700;border-radius:10px;padding:8px 10px;margin-bottom:8px;font-size:14px}
  .sr-row{display:flex;justify-content:space-between;gap:8px;font-size:13.5px;margin-top:6px}
  .sr-sub{font-size:12.5px;color:#475569;margin-top:2px}
  .sr-form{display:grid;gap:6px;margin-top:10px;border-top:1px solid #E2E8F0;padding-top:10px}
  .sr-form input{font:inherit;font-size:13px;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;width:100%;box-sizing:border-box}
  .sr-btn{font:inherit;font-size:13.5px;font-weight:700;border:0;border-radius:9px;padding:8px 10px;background:#047857;color:#fff;cursor:pointer}
  .sr-btn[disabled]{opacity:.6;cursor:default}
  .sr-msg{font-size:12.5px;margin-top:6px}
`;

/** The save-lead form under a result; calls send(type, body) → Promise<reply>. */
function leadFormHtml(phone) {
  return `<form class="sr-form" data-phone="${esc(phone)}">
    <input name="name" placeholder="নাম (না দিলেও চলবে)" maxlength="120">
    <input name="address" placeholder="ঠিকানা" maxlength="500">
    <input name="product" placeholder="পণ্য" maxlength="300">
    <input name="price" placeholder="দাম (৳)" inputmode="numeric" maxlength="10">
    <button class="sr-btn" type="submit">লিড সেভ করুন</button>
    <div class="sr-msg"></div>
  </form>`;
}

function wireLeadForm(root, send) {
  const form = root.querySelector(".sr-form");
  if (!form) return;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = form.querySelector("button");
    const msg = form.querySelector(".sr-msg");
    btn.disabled = true;
    msg.textContent = "সেভ হচ্ছে…";
    const f = new FormData(form);
    const res = await send("lead", {
      phone: form.dataset.phone,
      name: f.get("name"),
      address: f.get("address"),
      product: f.get("product"),
      price: toLatin(f.get("price") || "").replace(/[^0-9.]/g, ""),
    });
    btn.disabled = false;
    msg.style.color = res.ok ? "#047857" : "#DC2626";
    msg.textContent = res.ok ? "সেভ হয়েছে। প্যানেলের লিড তালিকায় পাবেন।" : res.error;
    if (res.ok) btn.disabled = true;
  });
}
