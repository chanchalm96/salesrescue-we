const $ = (id) => document.getElementById(id);
const send = (type, body) => new Promise((ok) => chrome.runtime.sendMessage({ type, body }, (r) => ok(r || { ok: false, error: "আবার চেষ্টা করুন।" })));
document.head.insertAdjacentHTML("beforeend", `<style>${CARD_CSS}</style>`);

async function show() {
  const { apiKey, shop } = await chrome.storage.local.get(["apiKey", "shop"]);
  $("keyBox").hidden = Boolean(apiKey);
  $("checkBox").hidden = !apiKey;
  if (shop) $("shop").textContent = shop;
}

$("saveKey").addEventListener("click", async () => {
  const key = $("key").value.trim();
  if (key.length < 10) return ($("keyMsg").textContent = "পুরো কী বসান।");
  await chrome.storage.local.set({ apiKey: key });
  $("keyMsg").textContent = "যাচাই হচ্ছে…";
  const res = await send("check", { ping: true });
  if (!res.ok && res.needKey) {
    await chrome.storage.local.remove("apiKey");
    $("keyMsg").style.color = "#DC2626";
    return ($("keyMsg").textContent = res.error);
  }
  if (res.shop) await chrome.storage.local.set({ shop: res.shop });
  $("keyMsg").textContent = "";
  show();
});

$("changeKey").addEventListener("click", async () => {
  await chrome.storage.local.remove(["apiKey", "shop"]);
  $("key").value = "";
  show();
});

$("checkForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const phone = normalizePhone($("phone").value);
  if (!phone) return ($("result").innerHTML = `<div class="err">১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন।</div>`);
  $("result").innerHTML = `<div class="sr-sub">চেক হচ্ছে…</div>`;
  const res = await send("check", { phone });
  if (!res.ok) return ($("result").innerHTML = `<div class="err">${esc(res.error)}</div>`);
  $("result").innerHTML = resultHtml(res) + (res.risk?.blacklisted ? "" : leadFormHtml(phone));
  wireLeadForm($("result"), send);
});

show();
