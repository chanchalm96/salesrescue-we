import { connection } from "next/server";
import { adminActor, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { listPlans, planLimitInput, savePlan } from "@/lib/billing";
import { HttpError, boolField, intField, json, optionalText, readJson, textField, toErrorResponse } from "@/lib/http";

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    return json({ ok: true, plans: await listPlans(false) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const admin = await requireAdmin();
    const body = await readJson(request);
    const name = textField(body.name, 60);
    if (name.length < 2) throw new HttpError(400, "প্যাকেজের নাম দিন।");
    const plan = await savePlan({
      name,
      priceMonthly: intField(body.priceMonthly, 0, 0, 1000000),
      description: optionalText(body.description, 300),
      sortOrder: intField(body.sortOrder, 0, 0, 1000),
      isActive: boolField(body.isActive, true),
      ...planLimitInput(body),
    });
    await audit({
      actor: adminActor(admin),
      action: "plan.create",
      targetType: "plan",
      targetId: plan.id,
      details: { name: plan.name, priceMonthly: plan.priceMonthly, isActive: plan.isActive, leadLimit: plan.leadLimit, courierChecksDay: plan.courierChecksDay, features: plan.features },
      request,
    });
    return json({ ok: true, plan });
  } catch (error) {
    return toErrorResponse(error);
  }
}
