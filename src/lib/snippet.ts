/** Vanilla checkout listener. The api key is a public ingest key, escaped with JSON.stringify. */
export function buildSnippet(origin: string, apiKey: string): string {
  const config = JSON.stringify({ origin, apiKey });
  return `(() => {
  var cfg = ${config};
  var timer = 0;
  var lastPhone = "";
  function banglaToAscii(value) {
    var map = "০১২৩৪৫৬৭৮৯";
    var digits = "";
    var text = String(value || "");
    for (var i = 0; i < text.length; i += 1) {
      var index = map.indexOf(text.charAt(i));
      if (index >= 0) digits += String(index);
      else if (text.charAt(i) >= "0" && text.charAt(i) <= "9") digits += text.charAt(i);
    }
    if (digits.indexOf("880") === 0) digits = "0" + digits.slice(3);
    else if (digits.length === 10 && digits.charAt(0) === "1") digits = "0" + digits;
    return /^01[3-9]\\d{8}$/.test(digits) ? digits : "";
  }
  function match(el, words) {
    var blob = ((el.name || "") + " " + (el.id || "") + " " + (el.placeholder || "") + " " + (el.getAttribute("autocomplete") || "")).toLowerCase();
    for (var i = 0; i < words.length; i += 1) if (blob.indexOf(words[i]) >= 0) return true;
    return false;
  }
  function firstValue(words, tags) {
    var nodes = document.querySelectorAll(tags);
    for (var i = 0; i < nodes.length; i += 1) {
      if (match(nodes[i], words) && nodes[i].value) return String(nodes[i].value).trim();
    }
    return "";
  }
  function payload() {
    var phoneInput = "";
    var nodes = document.querySelectorAll("input, textarea");
    for (var i = 0; i < nodes.length; i += 1) {
      var el = nodes[i];
      if (el.type === "tel" || match(el, ["phone", "mobile", "ফোন", "মোবাইল"])) {
        var normalized = banglaToAscii(el.value);
        if (normalized) { phoneInput = String(el.value || ""); break; }
      }
    }
    return {
      apiKey: cfg.apiKey,
      source: "snippet",
      phone: phoneInput,
      customerName: firstValue(["name", "নাম"], "input"),
      address: firstValue(["address", "ঠিকানা"], "input, textarea"),
      productSummary: document.title || "",
      cartValue: 0
    };
  }
  function send(beacon) {
    var body = payload();
    var phone = banglaToAscii(body.phone);
    if (!phone || phone === lastPhone && !beacon) return;
    lastPhone = phone;
    var json = JSON.stringify(body);
    var url = cfg.origin + "/api/capture";
    if (beacon && navigator.sendBeacon) {
      try { navigator.sendBeacon(url, new Blob([json], { type: "text/plain;charset=UTF-8" })); return; } catch (e) {}
    }
    fetch(url, {
      method: "POST",
      mode: "cors",
      credentials: "omit",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: json,
      keepalive: true
    }).catch(function () {});
  }
  function schedule() {
    window.clearTimeout(timer);
    timer = window.setTimeout(function () { send(false); }, 700);
  }
  document.addEventListener("input", schedule, true);
  document.addEventListener("change", schedule, true);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") send(true);
  });
})();`;
}
