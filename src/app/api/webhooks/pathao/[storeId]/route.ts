import { connection } from "next/server";
import { applyCourierStatus, storeWebhookToken, webhookTokenMatches } from "@/lib/courier-booking";
import { pathaoStatus } from "@/lib/pathao";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Pathao's integration check expects this fixed value back in a response header (from Pathao's
 * merchant API docs). It is public, the same for every merchant, and not a secret of ours.
 */
const PATHAO_INTEGRATION_HEADER = "X-Pathao-Merchant-Webhook-Integration-Secret";
const PATHAO_INTEGRATION_VALUE = "f3992ecc-59da-4cbe-a049-a13da2018d51";

function reply(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", [PATHAO_INTEGRATION_HEADER]: PATHAO_INTEGRATION_VALUE },
  });
}

/**
 * Pathao calls this when a parcel's status changes. The shop pastes this URL into Pathao → Developer
 * API → Webhook, and the secret from the connections hub as the webhook secret; Pathao sends it back
 * in the X-PATHAO-Signature header on every call.
 */
export async function POST(request: Request, context: { params: Promise<{ storeId: string }> }) {
  await connection();
  const { storeId } = await context.params;
  if (!UUID.test(storeId)) return reply({ status: "error", message: "Unknown shop." }, 404);
  const given = (request.headers.get("x-pathao-signature") ?? "").trim();
  let expected: string | null = null;
  try {
    expected = await storeWebhookToken(storeId);
  } catch {
    return reply({ status: "error", message: "Try again later." }, 503);
  }
  if (!webhookTokenMatches(expected, given)) return reply({ status: "error", message: "Unauthorized." }, 401);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return reply({ status: "error", message: "Invalid payload." }, 400);
  const event = String(body.event ?? "").trim();
  const consignmentId = String(body.consignment_id ?? "").trim();
  if (event.startsWith("order.") && consignmentId && event !== "order.created") {
    try {
      const amount = (value: unknown) => (value === undefined || value === null || value === "" ? null : Number(value));
      await applyCourierStatus(storeId, consignmentId.slice(0, 40), pathaoStatus(event), {
        charge: amount(body.delivery_fee),
        collected: amount(body.collected_amount),
      });
    } catch {
      return reply({ status: "error", message: "Try again later." }, 503);
    }
  }
  return reply({ status: "success", message: "Webhook received." }, 202);
}
