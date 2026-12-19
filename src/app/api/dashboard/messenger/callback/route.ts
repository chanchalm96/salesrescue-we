import { NextResponse, connection, type NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { getCurrentStore } from "@/lib/auth";
import { appOrigin } from "@/lib/http";
import { activatePage, listPages, pagesFromCode, PageTakenError, readState, savePages } from "@/lib/messenger";

const STATE_COOKIE = "sr_fb_state";

/** Facebook Login comes back here with a code; we save the shop's pages and turn one on if there is only one. */
export async function GET(request: NextRequest) {
  await connection();
  const origin = appOrigin(request);
  const back = (result: string) => {
    const response = NextResponse.redirect(`${origin}/dashboard?tab=connections&messenger=${result}`);
    response.cookies.set(STATE_COOKIE, "", { path: "/api/dashboard/messenger", maxAge: 0 });
    return response;
  };
  const store = await getCurrentStore();
  if (!store) return NextResponse.redirect(`${origin}/login`);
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
