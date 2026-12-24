import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { saveCaptureLead } from "@/lib/capture";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { findOpenTestLead, skipLeadSms } from "@/lib/leads";
import { findStoreByApiKey } from "@/lib/stores";
import { TEST_LEAD_NAME, TEST_LEAD_PHONE, TEST_LEAD_PRODUCT, type TestLeadLocale } from "@/lib/test-lead";

export async function POST(request: Request) {
  await connection();
  try {
    const sessionStore = await requireOwner();
    const store = await findStoreByApiKey(sessionStore.apiKey);
    if (!store || store.id !== sessionStore.id) throw new HttpError(401, "API কী সঠিক নয়।");

    const body = await readJson(request);
    const locale: TestLeadLocale = textField(body.locale, 2) === "en" ? "en" : "bn";
    const open = await findOpenTestLead(store.id);
    const saved = await saveCaptureLead(
      store,
      {
        phone: TEST_LEAD_PHONE,
        customerName: TEST_LEAD_NAME[locale],
        productSummary: TEST_LEAD_PRODUCT[locale],
        cartValue: 0,
        isDhaka: true,
      },
      "test",
      { existingId: open?.id },
    );
    await skipLeadSms(store.id, saved.lead.id);

    return json({
      ok: true,
      leadId: saved.lead.id,
      status: saved.lead.status,
      customerName: saved.lead.customerName,
      phone: saved.lead.phoneNormalized,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
