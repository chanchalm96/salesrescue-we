import { NextResponse, connection, type NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { getCurrentStore } from "@/lib/auth";
import { appOrigin } from "@/lib/http";
import { activatePage, listPages, pagesFromCode, PageTakenError, readState, savePages } from "@/lib/messenger";

const STATE_COOKIE = "sr_fb_state";
const APP_COOKIE = "sr_fb_app";
const APP_PACKAGE = "com.salesrescue.app";

/** A small page that opens the phone app again, with a button in case the browser blocks it. */
function backToApp(result: string): NextResponse {
  const ok = result === "connected" || result === "choose";
  const deep = `salesrescue://connections?messenger=${encodeURIComponent(result)}`;
  const intent = `intent://connections?messenger=${encodeURIComponent(result)}#Intent;scheme=salesrescue;package=${APP_PACKAGE};end`;
  const title = ok ? "Facebook পেজ যুক্ত হয়েছে" : "Facebook পেজ যুক্ত হয়নি";
  const html = `<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SalesRescue</title>
<style>body{font-family:system-ui,sans-serif;background:#f4f6f5;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center}
.c{background:#fff;border-radius:20px;padding:28px 22px;max-width:340px;width:88%;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.08)}
h1{font-size:20px;margin:8px 0 6px;color:#0f172a}p{color:#64748b;font-size:15px;line-height:1.5;margin:0 0 18px}
a{display:block;background:#2f7368;color:#fff;text-decoration:none;font-weight:700;padding:14px;border-radius:14px;font-size:16px}</style></head>
<body><div class="c"><div style="font-size:40px">${ok ? "✅" : "⚠️"}</div><h1>${title}</h1><p>অ্যাপে ফিরে যাচ্ছি… না গেলে নিচের বোতাম চাপুন।</p>
<a id="b" href="${intent}">অ্যাপে ফিরে যান</a></div>
<script>setTimeout(function(){location.href=${JSON.stringify(deep)}},150);setTimeout(function(){location.href=${JSON.stringify(intent)}},900);</script></body></html>`;
  const response = new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  return response;
}

/** Facebook Login comes back here with a code; we save the shop's pages and turn one on if there is only one. */
export async function GET(request: NextRequest) {
  await connection();
  const origin = appOrigin(request);
  const fromApp = request.cookies.get(APP_COOKIE)?.value === "1";
  const back = (result: string) => {
    const response = fromApp ? backToApp(result) : NextResponse.redirect(`${origin}/dashboard?tab=connections&messenger=${result}`);
    response.cookies.set(STATE_COOKIE, "", { path: "/api/dashboard/messenger", maxAge: 0 });
    response.cookies.set(APP_COOKIE, "", { path: "/api/dashboard/messenger", maxAge: 0 });
    return response;
  };
  const store = await getCurrentStore();
  if (!store) return NextResponse.redirect(`${origin}/login`);
  if (store.memberId) return NextResponse.redirect(`${origin}/dashboard`);
  const url = request.nextUrl;
  if (url.searchParams.get("error")) return back("cancelled");
  const state = readState(url.searchParams.get("state") ?? "");
  const nonce = request.cookies.get(STATE_COOKIE)?.value;
  const code = url.searchParams.get("code");
  if (!state || !nonce || state.nonce !== nonce || state.storeId !== store.id || !code) return back("expired");

  try {
    const pages = await pagesFromCode(code, `${origin}/api/dashboard/messenger/callback`);
    if (!pages.length) return back("nopages");
    await savePages(store.id, pages);
    await audit({ actor: { type: "store", id: store.id, label: store.name }, action: "messenger.connect", storeId: store.id, details: { pages: pages.length } }).catch(() => undefined);
    const saved = await listPages(store.id);
    if (pages.length === 1 && !saved.some((page) => page.active)) {
      try {
        await activatePage(store.id, pages[0].id);
        return back("connected");
      } catch (error) {
        return back(error instanceof PageTakenError ? "taken" : "choose");
      }
    }
    return back(saved.some((page) => page.active) ? "connected" : "choose");
  } catch (error) {
    console.error("messenger callback", error instanceof Error ? error.message : error);
    return back("error");
  }
}
