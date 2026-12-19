import { connection } from "next/server";
import { timingSafeStringEqual } from "@/lib/http";
import { handleWebhook, messengerConfigured, validSignature, type WebhookBody } from "@/lib/messenger";

/** Meta's one-time check when the webhook URL is saved in the app dashboard. */
export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const expected = process.env.META_WEBHOOK_VERIFY_TOKEN ?? "";
  const token = url.searchParams.get("hub.verify_token") ?? "";
  if (url.searchParams.get("hub.mode") === "subscribe" && expected && timingSafeStringEqual(token, expected)) {
    return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Forbidden", { status: 403 });
}

/** Customer messages from every connected page. Always answers fast; Meta retries on errors. */
export async function POST(request: Request) {
  await connection();
  if (!messengerConfigured()) return new Response("Not configured", { status: 503 });
  const raw = await request.text();
  if (raw.length > 1_000_000 || !validSignature(raw, request.headers.get("x-hub-signature-256"))) {
    return new Response("Bad signature", { status: 401 });
  }
  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  try {
    await handleWebhook(body);
  } catch (error) {
    console.error("messenger webhook", error instanceof Error ? error.message : error);
  }
  return new Response("EVENT_RECEIVED", { status: 200 });
}
