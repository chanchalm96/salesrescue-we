import { connection } from "next/server";
import { readStoreLogo } from "@/lib/store-logo";

/** A shop's logo. The link carries ?v=<time>, so a new logo gets a new link and this one can be cached. */
export async function GET(_request: Request, context: { params: Promise<{ storeId: string }> }) {
  await connection();
  const { storeId } = await context.params;
  const logo = await readStoreLogo(storeId).catch(() => null);
  if (!logo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(logo.bytes), {
    headers: {
      "Content-Type": logo.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
