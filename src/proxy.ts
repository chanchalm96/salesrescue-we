import { NextResponse, type NextRequest } from "next/server";

/**
 * Coarse gate for the super-admin area. It only looks at cookie presence and request origin
 * (no database), so it is cheap; every super-admin route and the page still verify the session,
 * 2FA and expiry themselves through requireAdmin() / getAdminSession().
 */
const ADMIN_COOKIES = ["__Host-sr_admin", "sr_admin"];
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);
// Reachable before 2FA is done: these check the half-finished session themselves.
const PRE_AUTH_API = new Set([
  "/api/super-admin/login",
  "/api/super-admin/logout",
  "/api/super-admin/mfa/setup",
  "/api/super-admin/mfa/confirm",
  "/api/super-admin/mfa/verify",
]);

// Behind Hostinger's proxy the app itself listens on an internal host, so the public host
// comes from the Host / X-Forwarded-Host headers, not from request.nextUrl.
function publicHosts(request: NextRequest): Set<string> {
  const hosts = new Set<string>([request.nextUrl.host]);
  for (const header of ["x-forwarded-host", "host"]) {
    for (const value of (request.headers.get(header) ?? "").split(",")) {
      const host = value.trim().toLowerCase();
      if (host) hosts.add(host);
    }
  }
  return hosts;
}

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return publicHosts(request).has(new URL(origin).host.toLowerCase());
  } catch {
    return false;
  }
}

// Hosts that are the SalesRescue app itself; any other host is a shop's own landing-page domain.
const APP_HOST = /(^|\.)salesrescue\.com$|^localhost$|^127\.0\.0\.1$|^\[?::1\]?$|^0\.0\.0\.0$|hostingersite\.com$|hstgr\.(io|net)$/;
const DOMAIN = /^([a-z0-9-]+\.)+[a-z]{2,24}$/;
// On a shop domain only these pass through as they are; every other path shows the shop's pages.
const SHOP_PASS = /^\/(_next\/|api\/public\/|landing-samples\/)|\.(ico|png|jpe?g|webp|svg|gif|woff2?)$/;

/** The host the visitor typed, when it is a shop's domain (not ours). */
function shopHost(request: NextRequest): string | null {
  const raw = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim().toLowerCase();
  const host = raw.replace(/:\d+$/, "").replace(/^www\./, "");
  if (!host || APP_HOST.test(host) || !DOMAIN.test(host)) return null;
  // Any sign of our own host (e.g. Hostinger passing it in another header) means it is the app.
  for (const h of publicHosts(request)) if (h.includes("salesrescue.com")) return null;
  return host;
}

function shopDomain(request: NextRequest, host: string): NextResponse {
  const { pathname } = request.nextUrl;
  let response: NextResponse;
  // Our own "is this domain pointed here?" check. Hostinger's CDN drops custom headers, so it reads a body.
  if (pathname === "/_sr/landing-check") response = new NextResponse(`sr-landing:${host}`, { headers: { "content-type": "text/plain", "cache-control": "no-store" } });
  else if (SHOP_PASS.test(pathname)) response = NextResponse.next();
  else if (pathname.startsWith("/api/")) response = NextResponse.json({ ok: false }, { status: 404 });
  else {
    const url = request.nextUrl.clone();
    url.pathname = `/d/${host}${pathname === "/" ? "" : pathname}`;
    response = NextResponse.rewrite(url);
  }
  response.headers.set("x-sr-landing", "1");
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = shopHost(request);
  if (host) return shopDomain(request, host);
  if (!pathname.startsWith("/super-admin") && !pathname.startsWith("/api/super-admin")) return NextResponse.next();
  const isApi = pathname.startsWith("/api/");

  // Cross-site form or script posts never reach admin actions.
  if (isApi && MUTATING.has(request.method) && !sameOrigin(request)) {
    return NextResponse.json({ ok: false, error: "অনুরোধটি এই সাইট থেকে আসেনি।" }, { status: 403 });
  }

  if (isApi && !PRE_AUTH_API.has(pathname) && !ADMIN_COOKIES.some((name) => request.cookies.has(name))) {
    return NextResponse.json({ ok: false, error: "অ্যাডমিন লগইন করা নেই।" }, { status: 401 });
  }

  const response = NextResponse.next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export const config = {
  // Every request, because a shop's domain can ask for any path; the checks above cost no database call.
  matcher: ["/((?!_next/static|_next/image).*)"],
};
