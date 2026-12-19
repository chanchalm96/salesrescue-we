import { connection } from "next/server";
import { adminActor, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { REPORT_STATUSES, updateReport, type ReportStatus } from "@/lib/support-reports";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "রিপোর্ট পাওয়া যায়নি।");
    const body = await readJson(request);
    const input: { status?: ReportStatus; reply?: string | null } = {};
    if (body.status !== undefined) {
      if (!REPORT_STATUSES.includes(body.status as ReportStatus)) throw new HttpError(400, "অবস্থা সঠিক নয়।");
      input.status = body.status as ReportStatus;
    }
    if (body.reply !== undefined) input.reply = textField(body.reply, 2000) || null;
    if (input.status === undefined && input.reply === undefined) throw new HttpError(400, "কিছু বদলানো হয়নি।");
    const report = await updateReport(id, input);
    if (!report) throw new HttpError(404, "রিপোর্ট পাওয়া যায়নি।");
    await audit({ actor: adminActor(admin), storeId: report.storeId, action: "support.report_update", targetType: "support_report", targetId: id, details: { status: input.status, replied: Boolean(input.reply) }, request });
    return json({ ok: true, report });
  } catch (error) {
    return toErrorResponse(error);
  }
}
