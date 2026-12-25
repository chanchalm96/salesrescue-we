// Puts a small "চেক" button after every Bangladeshi mobile number on the page.
// It only reads text and adds its own buttons; it never changes or sends anything on Facebook.
(() => {
  const PHONE = /(?:\+?(?:880|৮৮০)[\s-]?[0০]?|[0০])[1১][\s-]?[3-9৩-৯](?:[\s-]?[0-9০-৯]){8}(?![0-9০-৯])/g;
  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "CODE"]);
  const seen = new WeakSet();
  const send = (type, body) => new Promise((ok) => chrome.runtime.sendMessage({ type, body }, (r) => ok(r || { ok: false, error: "এক্সটেনশন আবার চালু করুন (পেজ রিফ্রেশ দিন)।" })));

  function skip(el) {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (SKIP.has(n.tagName) || n.isContentEditable || n.dataset?.srBadge !== undefined || n.id === "sr-panel-host") return true;
    }
    return false;
  }

  function badge(phone) {
    const host = document.createElement("span");
    host.dataset.srBadge = "";
    host.style.cssText = "display:inline-block;margin-left:4px;vertical-align:middle";
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>button{font:600 11px/1.6 system-ui,sans-serif;color:#fff;background:#047857;border:0;border-radius:999px;padding:0 7px;cursor:pointer}button:hover{background:#065F46}</style><button type="button" title="SalesRescue দিয়ে এই নম্বর চেক করুন">চেক</button>`;
    root.querySelector("button").addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openPanel(phone);
    });
    return host;
  }

  function scanText(node) {
    if (seen.has(node)) return;
    seen.add(node);
    const text = node.nodeValue;
    if (!text || text.length < 11 || !/[0-9০-৯]{3}/.test(text)) return;
    const parent = node.parentElement;
    if (!parent || skip(parent)) return;
    PHONE.lastIndex = 0;
    const phones = [];
    let m;
    while ((m = PHONE.exec(text))) {
      const p = normalizePhone(m[0]);
      if (p && !phones.includes(p)) phones.push(p);
    }
    if (!phones.length) return;
    const next = node.nextSibling;
    if (next && next.dataset && next.dataset.srBadge !== undefined) return;
    const frag = document.createDocumentFragment();
    phones.slice(0, 2).forEach((p) => frag.appendChild(badge(p)));
    parent.insertBefore(frag, next);
  }

  function scan(root) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) return scanText(root);
    if (root.nodeType !== Node.ELEMENT_NODE || skip(root)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    let count = 0;
    while ((n = walker.nextNode()) && count++ < 4000) scanText(n);
  }

  // Facebook changes the page all the time; look at new parts in small batches.
  const pending = new Set();
  let timer = 0;
  new MutationObserver((list) => {
    for (const rec of list) {
      if (rec.type === "characterData") {
        seen.delete(rec.target);
        pending.add(rec.target);
      }
      rec.addedNodes.forEach((n) => pending.add(n));
    }
    if (!timer) timer = setTimeout(() => {
      timer = 0;
      const batch = [...pending];
      pending.clear();
      batch.forEach(scan);
    }, 400);
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  scan(document.body);

  // ---- result panel (bottom right, its own style so Facebook's CSS can't touch it) ----
  let panelRoot = null;
  function ensurePanel() {
    if (panelRoot) return panelRoot;
    const host = document.createElement("div");
    host.id = "sr-panel-host";
    host.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483647";
    document.documentElement.appendChild(host);
    panelRoot = host.attachShadow({ mode: "closed" });
    panelRoot.innerHTML = `<style>
      .box{width:300px;max-height:75vh;overflow:auto;background:#fff;color:#0F172A;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.25);padding:12px 14px;font:14px/1.5 system-ui,"Noto Sans Bengali",sans-serif}
      .top{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
      .brand{font-weight:800;color:#047857}.x{border:0;background:none;font-size:20px;cursor:pointer;color:#64748B}
      .phone{font-weight:700;font-size:15px;margin-bottom:6px}.err{color:#DC2626;font-size:13px}
      ${CARD_CSS}</style><div class="box" hidden><div class="top"><span class="brand">SalesRescue</span><button class="x" title="বন্ধ">×</button></div><div class="body"></div></div>`;
    panelRoot.querySelector(".x").addEventListener("click", () => (panelRoot.querySelector(".box").hidden = true));
    return panelRoot;
  }

  async function openPanel(phone) {
    const root = ensurePanel();
    const box = root.querySelector(".box");
    const body = root.querySelector(".body");
    box.hidden = false;
    const pretty = phone.replace(/^(\d{5})(\d{6})$/, "$1-$2");
    body.innerHTML = `<div class="phone">${esc(bnNum(pretty))}</div><div class="sr-sub">চেক হচ্ছে…</div>`;
    const res = await send("check", { phone });
    if (!res.ok) {
      body.innerHTML = `<div class="phone">${esc(bnNum(pretty))}</div><div class="err">${esc(res.error)}</div>`;
      return;
    }
    body.innerHTML = `<div class="phone">${esc(bnNum(pretty))}</div>${resultHtml(res)}${res.risk?.blacklisted ? "" : leadFormHtml(phone)}`;
    wireLeadForm(body, send);
  }
})();
