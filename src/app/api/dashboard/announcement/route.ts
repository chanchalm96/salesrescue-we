import { connection } from "next/server";
import { shopAnnouncement } from "@/lib/announcement";
import { requireStore } from "@/lib/auth";
import { json, toErrorResponse } from "@/lib/http";

export async function GET() {
  await connection();
  try {
    await requireStore();
    return json({ ok: true, announcement: await shopAnnouncement() });
  } catch (error) {
    return toErrorResponse(error);
  }
}
