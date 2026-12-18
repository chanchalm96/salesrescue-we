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

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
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
  matcher: ["/super-admin", "/super-admin/:path*", "/api/super-admin/:path*"],
};
