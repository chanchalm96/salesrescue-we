const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const [mode, a] = process.argv.slice(2);
  const D = __dirname;
  const b = await chromium.launch();
  const M=process.env.M||"";const VW=M?1080:1920,VH=M==="vt"?1920:1080;const p = await b.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  await p.goto("file://" + D + "/ad.html"+(M?"#"+M:""), { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);
  if (mode === "preview") {
    const ts = a.split(",").map(Number);
    for (const t of ts) { await p.evaluate(t => render(t), t); await p.screenshot({ path: `${D}/pv_${M}${t}.jpg`, type: "jpeg", quality: 80 }); }
  } else {
    const total = await p.evaluate(() => TOTAL);
    fs.mkdirSync(D + "/frames"+M, { recursive: true });
    const n = Math.round(total * 30);
    for (let i = 0; i < n; i++) {
      await p.evaluate(t => render(t), i / 30);
      await p.screenshot({ path: `${D}/frames${M}/${String(i).padStart(5, "0")}.jpg`, type: "jpeg", quality: 92 });
    }
    console.log("frames", n);
  }
  await b.close();
})();
