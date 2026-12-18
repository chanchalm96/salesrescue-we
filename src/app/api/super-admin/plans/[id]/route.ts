import { connection } from "next/server";
import { adminActor, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { findPlan, planLimitInput, savePlan } from "@/lib/billing";
import { HttpError, boolField, intField, json, optionalText, readJson, textField, toErrorResponse } from "@/lib/http";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const current = await findPlan(id);
    if (!current) throw new HttpError(404, "প্যাকেজ পাওয়া যায়নি।");
    const body = await readJson(request);
    const name = "name" in body ? textField(body.name, 60) : current.name;
    if (name.length < 2) throw new HttpError(400, "প্যাকেজের নাম দিন।");
    const plan = await savePlan({
      id,
      name,
      priceMonthly: "priceMonthly" in body ? intField(body.priceMonthly, current.priceMonthly, 0, 1000000) : current.priceMonthly,
      description: "description" in body ? optionalText(body.description, 300) : current.description,
      sortOrder: "sortOrder" in body ? intField(body.sortOrder, current.sortOrder, 0, 1000) : current.sortOrder,
      isActive: "isActive" in body ? boolField(body.isActive, current.isActive) : current.isActive,
      ...planLimitInput(body, current),
    });
    await audit({
      actor: adminActor(admin),
      action: "plan.update",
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
