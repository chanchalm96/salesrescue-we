// Every call to SalesRescue goes from here, so Facebook's page rules never block it.
const API = "https://salesrescue.com/api/extension/";

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (!msg || (msg.type !== "check" && msg.type !== "lead")) return false;
  chrome.storage.local.get("apiKey").then(async ({ apiKey }) => {
    if (!apiKey) return reply({ ok: false, error: "আগে এক্সটেনশনে আপনার দোকানের API কী বসান (উপরের SalesRescue আইকনে চাপুন)।", needKey: true });
    try {
      const res = await fetch(API + msg.type, {
        method: "POST",
        headers: { "content-type": "application/json", "x-salesrescue-key": apiKey },
        body: JSON.stringify(msg.body || {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) return reply({ ok: false, error: data.error || data.message || "কিছু একটা সমস্যা হয়েছে, আবার চেষ্টা করুন।", needKey: res.status === 401 });
      reply(data);
    } catch {
      reply({ ok: false, error: "ইন্টারনেট সংযোগ দেখুন, তারপর আবার চেষ্টা করুন।" });
    }
  });
  return true;
});
