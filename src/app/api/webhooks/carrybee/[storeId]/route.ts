import { connection } from "next/server";
import { carrybeeStatus } from "@/lib/carrybee";
import { applyCourierStatus, storeWebhookToken, webhookTokenMatches } from "@/lib/courier-booking";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Carrybee sends the shop's webhook secret in this header and expects it echoed back with HTTP 202. */
const HEADER = "X-CB-Webhook-Integration-Header";

function reply(body: Record<string, unknown>, status: number, secret?: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...(secret ? { [HEADER]: secret } : {}) },
  });
}

/**
 * Carrybee calls this when a parcel's status changes. The shop pastes this URL into Carrybee's
 * merchant panel → Webhook, and the secret from the connections hub as the webhook secret. The first
 * call is a handshake ({type: "handshake"}) that only needs the secret echoed back.
 */
export async function POST(request: Request, context: { params: Promise<{ storeId: string }> }) {
  await connection();
  const { storeId } = await context.params;
  if (!UUID.test(storeId)) return reply({ error: true, message: "Unknown shop." }, 404);
  // Carrybee's guide names this header; one published client reads X-Carrybee-Webhook-Signature, so accept both.
  const given = (request.headers.get(HEADER) ?? request.headers.get("x-carrybee-webhook-signature") ?? "").trim();
  let expected: string | null = null;
  try {
    expected = await storeWebhookToken(storeId);
  } catch {
    return reply({ error: true, message: "Try again later." }, 503);
  }
  if (!expected || !webhookTokenMatches(expected, given)) return reply({ error: true, message: "Unauthorized." }, 401);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return reply({ error: true, message: "Invalid payload." }, 400, expected);
  if (body.type === "handshake") return reply({ received: true, message: "Handshake accepted." }, 202, expected);
  const event = String(body.event ?? body.type ?? "").trim();
  const consignmentId = String(body.consignment_id ?? "").trim();
  if (event.startsWith("order.") && consignmentId && event !== "order.created" && event !== "order.updated") {
    try {
      const amount = (value: unknown) => (value === undefined || value === null || value === "" ? null : Number(value));
      const fee = amount(body.delivery_fee);
      const codFee = amount(body.cod_fee);
      await applyCourierStatus(storeId, consignmentId.slice(0, 40), carrybeeStatus(event), {
        charge: fee === null ? null : fee + (codFee ?? 0),
        collected: amount(body.collected_amount),
      });
    } catch {
      return reply({ error: true, message: "Try again later." }, 503, expected);
    }
  }
  return reply({ received: true, message: "Webhook received." }, 202, expected);
}
