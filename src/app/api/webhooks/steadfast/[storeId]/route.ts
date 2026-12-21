import { connection } from "next/server";
import { applyCourierStatus, storeWebhookToken, webhookTokenMatches } from "@/lib/courier-booking";
import { json } from "@/lib/http";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Steadfast calls this when a parcel's delivery status changes. The shop pastes this URL and the
 * Auth Token from the connections hub into Steadfast → API → Webhook; the token arrives as a Bearer header.
 */
export async function POST(request: Request, context: { params: Promise<{ storeId: string }> }) {
  await connection();
  const { storeId } = await context.params;
  if (!UUID.test(storeId)) return json({ status: "error", message: "Unknown shop." }, 404);
  const header = request.headers.get("authorization") ?? "";
  const given = header.replace(/^Bearer\s+/i, "").trim();
  let expected: string | null = null;
  try {
    expected = await storeWebhookToken(storeId);
  } catch {
    return json({ status: "error", message: "Try again later." }, 503);
  }
  if (!webhookTokenMatches(expected, given)) return json({ status: "error", message: "Unauthorized." }, 401);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return json({ status: "error", message: "Invalid payload." }, 400);
  const type = String(body.notification_type ?? "");
  const consignmentId = String(body.consignment_id ?? "").trim();
  const status = String(body.status ?? "").trim();
  if (type === "delivery_status" && consignmentId && status) {
    try {
      const amount = (value: unknown) => (value === undefined || value === null || value === "" ? null : Number(value));
      await applyCourierStatus(storeId, consignmentId.slice(0, 40), status, {
        charge: amount(body.delivery_charge),
        collected: amount(body.cod_amount),
      });
    } catch {
      return json({ status: "error", message: "Try again later." }, 503);
    }
  }
  return json({ status: "success", message: "Webhook received successfully." });
}
