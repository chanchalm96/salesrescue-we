import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getPaymentSettings, savePaymentSettings } from "@/lib/billing";
import { json, readJson, textField, toErrorResponse } from "@/lib/http";

export async function GET() {
  await connection();
  try {
    const admin = await requireAdmin();
    return json({ ok: true, email: admin.email, payment: await getPaymentSettings() });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  await connection();
  try {
    await requireAdmin();
    const body = await readJson(request);
    const payment = await savePaymentSettings({
      bkashNumber: textField(body.bkashNumber, 30),
      nagadNumber: textField(body.nagadNumber, 30),
      instructions: textField(body.instructions, 600),
    });
    return json({ ok: true, payment });
  } catch (error) {
    return toErrorResponse(error);
  }
}
