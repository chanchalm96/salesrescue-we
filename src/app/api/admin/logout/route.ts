import { cookies } from "next/headers";
import { connection } from "next/server";
import { ADMIN_COOKIE, adminCookieOptions, logoutAdmin } from "@/lib/admin-auth";
import { json, toErrorResponse } from "@/lib/http";

export async function POST() {
  await connection();
  try {
    const jar = await cookies();
    await logoutAdmin(jar.get(ADMIN_COOKIE)?.value);
    jar.set(ADMIN_COOKIE, "", { ...adminCookieOptions(), maxAge: 0 });
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
