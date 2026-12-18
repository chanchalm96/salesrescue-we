import { cookies } from "next/headers";
import { connection } from "next/server";
import { ADMIN_COOKIE, adminActor, adminCookieOptions, getCurrentAdmin, logoutAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { json, toErrorResponse } from "@/lib/http";

export async function POST(request: Request) {
  await connection();
  try {
    const jar = await cookies();
    const admin = await getCurrentAdmin().catch(() => null);
    await logoutAdmin(jar.get(ADMIN_COOKIE)?.value);
    jar.set(ADMIN_COOKIE, "", { ...adminCookieOptions(), maxAge: 0 });
    if (admin) await audit({ actor: adminActor(admin), action: "admin.logout", request });
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
