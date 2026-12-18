import { connection } from "next/server";
import { DatabaseConfigError } from "@/lib/db";
import { appOrigin } from "@/lib/http";
import { buildSnippet } from "@/lib/snippet";
import { findStoreByApiKey } from "@/lib/stores";

function script(body: string, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: Request, context: { params: Promise<{ apiKey: string }> }) {
  await connection();
  try {
    const { apiKey } = await context.params;
    const store = await findStoreByApiKey(apiKey);
    if (!store) return script("/* SalesRescue: unknown api key */", 404);
    return script(buildSnippet(appOrigin(request), store.apiKey));
  } catch (error) {
    if (error instanceof DatabaseConfigError) {
      return script("console.warn('SalesRescue: database is not configured');", 503);
    }
    console.error("snippet failed");
    return script("/* SalesRescue: snippet unavailable */", 500);
  }
}
