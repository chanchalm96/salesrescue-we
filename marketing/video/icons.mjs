const D = "/home/user/salesrescue-we/node_modules/lucide-react/dist/esm/icons/";
const names = ["package","truck","shopping-cart","x","undo-2","trending-down","trending-up","shield-check","message-circle","send","check","wallet","clock","circle-check","coins","smartphone","sparkles","arrow-right","phone","map-pin","badge-check","bell"];
const out = {};
for (const n of names) {
  const m = await import(D + n + ".mjs");
  out[n] = m.__iconData.node.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
}
console.log(JSON.stringify(out));
