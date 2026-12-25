import { connection } from "next/server";
import { sitePixelId } from "@/lib/site-pixel";

/** SalesRescue's own pixel id for the public site (empty when not set). */
export async function GET() {
  await connection();
  return Response.json({ pixelId: sitePixelId() }, { headers: { "Cache-Control": "public, max-age=300" } });
}
