import { connection } from "next/server";
import { changeAdminPassword, requireAdmin } from "@/lib/admin-auth";
import { json, readJson, toErrorResponse } from "@/lib/http";

export async function POST(request: Request) {
  await connection();
  try {
    const admin = await requireAdmin();
    const body = await readJson(request);
    const current = typeof body.current === "string" ? body.current : "";
    const next = typeof body.next === "string" ? body.next : "";
    await changeAdminPassword(request, admin, current, next);
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
