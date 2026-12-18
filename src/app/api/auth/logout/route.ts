import { cookies } from "next/headers";
import { connection } from "next/server";
import { destroySession, SESSION_COOKIE } from "@/lib/auth";
import { json, toErrorResponse } from "@/lib/http";

export async function POST() {
  await connection();
  try {
    const jar = await cookies();
    const token = jar.get(SESSION_COOKIE)?.value;
    await destroySession(token);
    jar.set(SESSION_COOKIE, "", { ...sessionClear(), maxAge: 0 });
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}

function sessionClear() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };
}
