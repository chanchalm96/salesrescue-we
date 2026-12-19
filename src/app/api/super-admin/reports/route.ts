import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { json, toErrorResponse } from "@/lib/http";
import { listAllReports, openReportCount, REPORT_STATUSES, type ReportStatus } from "@/lib/support-reports";

export async function GET(request: Request) {
  await connection();
  try {
    await requireAdmin();
    const params = new URL(request.url).searchParams;
    if (params.get("count") === "1") return json({ ok: true, open: await openReportCount() });
    const raw = params.get("status") ?? "active";
    const status = raw === "all" ? null : raw === "active" ? "active" : REPORT_STATUSES.includes(raw as ReportStatus) ? (raw as ReportStatus) : "active";
    const [reports, open] = await Promise.all([listAllReports(status), openReportCount()]);
    return json({ ok: true, reports, open });
  } catch (error) {
    return toErrorResponse(error);
  }
}
