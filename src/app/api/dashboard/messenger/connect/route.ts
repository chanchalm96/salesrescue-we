import { randomBytes } from "node:crypto";
import { NextResponse, connection } from "next/server";
import { getCurrentStore } from "@/lib/auth";
import { appOrigin } from "@/lib/http";
import { loginUrl, messengerConfigured, signState } from "@/lib/messenger";

const STATE_COOKIE = "sr_fb_state";
const APP_COOKIE = "sr_fb_app";

/** "Connect Facebook page" button: off to Facebook Login, back to /callback. */
export async function GET(request: Request) {
  await connection();
  const origin = appOrigin(request);
  const store = await getCurrentStore();
  if (!store) return NextResponse.redirect(`${origin}/login`);
  if (store.memberId) return NextResponse.redirect(`${origin}/dashboard`);
  if (!messengerConfigured()) return NextResponse.redirect(`${origin}/dashboard?tab=connections&messenger=unconfigured`);
  const nonce = randomBytes(16).toString("base64url");
  const response = NextResponse.redirect(loginUrl(`${origin}/api/dashboard/messenger/callback`, signState(store.id, nonce)));
  response.cookies.set(STATE_COOKIE, nonce, {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    sameSite: "lax",
    path: "/api/dashboard/messenger",
    maxAge: 15 * 60,
  });
  // Started from the phone app: send the shop back to the app afterwards, not to the web panel.
  const fromApp = new URL(request.url).searchParams.get("app") === "1";
  response.cookies.set(APP_COOKIE, fromApp ? "1" : "", {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    sameSite: "lax",
    path: "/api/dashboard/messenger",
    maxAge: fromApp ? 15 * 60 : 0,
  });
  return response;
}
