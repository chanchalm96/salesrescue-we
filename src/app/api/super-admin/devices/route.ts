import { cookies } from "next/headers";
import { connection } from "next/server";
import { forgetTrustedDevices, listTrustedDevices, requireAdmin, TRUST_COOKIE, trustCookieOptions } from "@/lib/admin-auth";
import { json, toErrorResponse } from "@/lib/http";

/** Browsers that skip the authenticator code for 30 days. */
export async function GET() {
  await connection();
  try {
    const admin = await requireAdmin();
    return json({ ok: true, devices: await listTrustedDevices(admin) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Forget them all, including this browser. */
export async function DELETE(request: Request) {
  await connection();
  try {
    const admin = await requireAdmin();
    await forgetTrustedDevices(request, admin);
    (await cookies()).set(TRUST_COOKIE, "", { ...trustCookieOptions(), maxAge: 0 });
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
