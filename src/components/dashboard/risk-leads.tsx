"use client";

import { CourierDetailDialog } from "@/components/dashboard/courier-detail";
import { useI18n } from "@/components/dashboard/prefs";
import { panel } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { formatLeadWhen } from "@/lib/locale-format";
import { toWaNumber } from "@/lib/phone";
import type { LeadView } from "@/lib/view-types";
import { AlertTriangle, Ban, CheckCircle2, MessageCircle, Phone, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type Props = {
  /** Bumped by the parent when the block list changes, so blocked numbers refresh here too. */
  reloadKey: number;
  onChanged: () => void;
  onBlocked: () => void;
  onSettings: () => void;
};

const CANCELLED = new Set(["cancelled", "refunded", "failed", "trash"]);

function isCancelled(lead: LeadView): boolean {
  return CANCELLED.has(lead.externalStatus ?? "");
}

function ratioOf(lead: LeadView): number | null {
  const value = lead.courierSummary.successRatio;
  return typeof value === "number" ? value : null;
}

/** High-risk and blocked orders from the last 30 days, with the actions an owner needs. */
export function RiskyLeads({ reloadKey, onChanged, onBlocked, onSettings }: Props) {
  const { locale, tr, count, taka } = useI18n();
  const [leads, setLeads] = useState<LeadView[] | null>(null);
  const [busy, setBusy] = useState("");
  const [courierLead, setCourierLead] = useState<LeadView | null>(null);
  const closeCourier = useCallback(() => setCourierLead(null), []);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api<{ leads: LeadView[] }>("/api/dashboard/leads?risk=1", { signal: controller.signal })
      .then((data) => setLeads(data.leads))
      .catch(() => {
        if (!controller.signal.aborted) setLeads([]);
      });
    return () => controller.abort();
  }, [reloadKey, reload]);

  async function act(lead: LeadView, body: Record<string, unknown>, after?: () => void) {
    setBusy(lead.id);
    setError("");
    try {
      await api(`/api/dashboard/leads/${lead.id}`, { method: "PATCH", body: JSON.stringify(body) });
      setReload((value) => value + 1);
      onChanged();
      after?.();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : tr("সেভ করা যায়নি।", "Could not save."));
    } finally {
      setBusy("");
    }
  }

  const pending = (leads ?? []).filter((lead) => lead.status !== "blocked" && lead.riskLevel === "high" && lead.callStatus === "pending" && !isCancelled(lead)).length;

  return (
    <section className={`${panel} p-5 sm:p-6`}>
      {courierLead ? (
        <CourierDetailDialog
          phone={courierLead.phoneNormalized || courierLead.phoneRaw || ""}
          name={courierLead.customerName}
          summary={courierLead.courierSummary}
          isDhaka={courierLead.isDhaka}
          onClose={closeCourier}
        />
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B]/15 text-[#FBBF24]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">{tr("ঝুঁকির অর্ডার", "Risky orders")}</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-[#94A3B8]">
              {tr(
                "গত ৩০ দিনে যেসব নম্বরের কুরিয়ার রেশিও কম বা ব্লকলিস্টে আছে। পাঠানোর আগে কল করে কনফার্ম করুন, তারপর নিচে ফল চাপুন।",
                "Numbers from the last 30 days with a low courier ratio or on your block list. Call to confirm before shipping, then mark the result below.",
              )}
            </p>
          </div>
        </div>
        {pending > 0 ? (
          <span className="rounded-full bg-[#EF4444]/15 px-3 py-1.5 text-xs font-semibold text-[#FCA5A5]">
            {tr(`${count(pending)}টা কল বাকি`, `${count(pending)} to call`)}
          </span>
        ) : null}
      </div>

      {error ? <p className="mt-3 text-sm text-[#FCA5A5]">{error}</p> : null}

      {leads === null ? (
        <p className="mt-4 text-sm text-[#94A3B8]">{tr("লোড হচ্ছে…", "Loading…")}</p>
      ) : leads.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-[#94A3B8]">
          {tr("গত ৩০ দিনে কোনো ঝুঁকির অর্ডার নেই।", "No risky orders in the last 30 days.")}
        </p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {leads.map((lead) => {
            const phone = lead.phoneNormalized ?? lead.phoneRaw ?? "";
            const wa = phone ? toWaNumber(phone) : null;
            const ratio = ratioOf(lead);
            const blocked = lead.status === "blocked" || lead.riskLevel === "blocked";
            const cancelled = isCancelled(lead);
            const done = cancelled || lead.callStatus === "confirmed" || lead.callStatus === "fake";
            return (
              <li key={lead.id} className={`rounded-2xl border px-4 py-3 ${blocked ? "border-[#EF4444]/30 bg-[#EF4444]/[0.06]" : done ? "border-white/10 bg-white/[0.02]" : "border-[#F59E0B]/35 bg-[#F59E0B]/[0.06]"}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-white">
                      {lead.customerName || tr("নাম নেই", "No name")}{" "}
                      <span className="font-numeric font-normal tabular-nums text-[#CBD5E1]">· {phone}</span>
                    </p>
                    <p className="mt-0.5 text-[13px] leading-5 text-[#94A3B8]">
                      {lead.productSummary ? `${lead.productSummary} · ` : ""}
                      {lead.cartValue > 0 ? `${taka(lead.cartValue)} · ` : ""}
                      {formatLeadWhen(lead.createdAt, locale)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                    {blocked ? (
                      <span className="rounded-full bg-[#EF4444]/15 px-2.5 py-1 text-[#FCA5A5]">{tr("ব্লক করা হয়েছে", "Blocked")}</span>
                    ) : (
                      <button
                        type="button"
                        className="rounded-full bg-[#F59E0B]/15 px-2.5 py-1 text-[#FBBF24] underline-offset-2 hover:underline"
                        onClick={() => setCourierLead(lead)}
                        title={tr("কুরিয়ার রেকর্ড দেখুন", "See courier record")}
                      >
                        {ratio === null ? tr("রেশিও নেই", "No ratio") : tr(`রেশিও ${count(ratio)}%`, `Ratio ${count(ratio)}%`)}
                      </button>
                    )}
                    {lead.advanceRequired > 0 ? (
                      <span className="rounded-full bg-white/10 px-2.5 py-1 text-white">
                        {tr("অগ্রিম", "Advance")} {taka(lead.advanceRequired)}
                        {lead.advanceTrxId ? ` · TrxID ${lead.advanceTrxId}` : ""}
                      </span>
                    ) : null}
                    {cancelled ? (
                      <span className="rounded-full bg-white/10 px-2.5 py-1 text-white">
                        {lead.externalStatus === "refunded" ? tr("রিফান্ড হয়েছে", "Refunded") : tr("বাতিল", "Cancelled")}
                      </span>
                    ) : null}
                    {lead.callStatus === "confirmed" ? (
                      <span className="rounded-full bg-[#10B981]/15 px-2.5 py-1 text-[#34D399]">{tr("কনফার্ম", "Confirmed")}</span>
                    ) : lead.callStatus === "fake" ? (
                      <span className="rounded-full bg-[#EF4444]/15 px-2.5 py-1 text-[#FCA5A5]">{tr("ফেক", "Fake")}</span>
                    ) : null}
                  </div>
                </div>
                {!blocked ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {phone && !cancelled ? (
                      <a className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#10B981] px-3.5 text-sm font-semibold text-[#04110C]" href={`tel:${phone}`}>
                        <Phone className="h-4 w-4" aria-hidden="true" />
                        {tr("কল", "Call")}
                      </a>
                    ) : null}
                    {wa && !cancelled ? (
                      <a className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#25D366]/90 px-3.5 text-sm font-semibold text-[#04110C]" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        WhatsApp
                      </a>
                    ) : null}
                    {!cancelled ? <button type="button" disabled={busy === lead.id} onClick={() => act(lead, { callStatus: "confirmed" })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-50">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {tr("কনফার্ম হয়েছে", "Confirmed")}
                    </button> : null}
                    <button type="button" disabled={busy === lead.id} onClick={() => act(lead, { callStatus: "fake" })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-50">
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      {tr("ফেক", "Fake")}
                    </button>
                    {phone ? (
                      <button
                        type="button"
                        disabled={busy === lead.id}
                        onClick={() => act(lead, { blacklist: true, reason: tr("রিস্ক গার্ড থেকে ব্লক", "Blocked from Risk Guard") }, onBlocked)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#EF4444]/40 px-3.5 text-sm font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/10 disabled:opacity-50"
                      >
                        <Ban className="h-4 w-4" aria-hidden="true" />
                        {tr("ব্লকলিস্টে দিন", "Block number")}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-4 text-[13px] leading-5 text-[#94A3B8]">
        {tr("কোন রেশিওর নিচে \"ঝুঁকির\" ধরা হবে, সেটা সেটিংসে ঠিক করুন।", "Choose the ratio below which an order counts as risky in Settings.")}{" "}
        <button type="button" onClick={onSettings} className="font-semibold text-[#34D399] underline-offset-2 hover:underline">
          {tr("সেটিংস খুলুন", "Open settings")}
        </button>
      </p>
    </section>
  );
}
