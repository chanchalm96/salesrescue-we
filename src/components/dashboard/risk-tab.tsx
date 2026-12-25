"use client";

import { NetworkBox, type NetworkView } from "@/components/dashboard/network-box";
import { byParcels, CourierLogo, isEmptyCourier } from "@/components/courier-logo";

import { CourierPlanBadge } from "@/components/dashboard/courier-plan";
import { RiskyLeads } from "@/components/dashboard/risk-leads";
import { TrustGauge, type GaugeMode } from "@/components/dashboard/trust-gauge";
import { useI18n } from "@/components/dashboard/prefs";
import { api } from "@/lib/api-client";
import type { CourierPlan, FraudReport } from "@/lib/courier";
import { darkField, panel, quietBtn } from "@/components/dashboard/theme";
import type { BlacklistEntry } from "@/lib/view-types";
import { ShieldBan } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

type RiskPayload = {
  phone: string;
  risk: {
    codDecision: string;
    riskLevel: string;
    riskScore: number;
    advanceRequired: number;
    duplicateWarning: boolean;
    blacklisted: boolean;
    courier: {
      source: string;
      successRatio: number | null;
      totalOrders: number;
      deliveredOrders: number;
      cancelledOrders: number;
      label: string;
      note?: string;
      reports?: FraudReport[];
      providerBreakdown: Record<string, { total: number; delivered: number; cancelled: number; ratio: number | null; name?: string; range?: string; ratioOnly?: boolean }>;
    };
    network?: NetworkView;
  };
  courierPlan?: CourierPlan;
};

export function RiskTab({
  dhakaAdvance,
  outsideDhakaAdvance,
  onChanged = () => undefined,
  onSettings = () => undefined,
}: {
  dhakaAdvance: number;
  outsideDhakaAdvance: number;
  onChanged?: () => void;
  onSettings?: () => void;
}) {
  const { t, count, taka, percent, message, courier } = useI18n();
  const copy = t.risk;
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<RiskPayload | null>(null);
  const [entries, setEntries] = useState<BlacklistEntry[]>([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [courierPlan, setCourierPlan] = useState<CourierPlan | null>(null);
  const [listVersion, setListVersion] = useState(0);

  function gaugeMode(payload: RiskPayload | null): GaugeMode {
    if (!payload) return { kind: "idle" };
    if (payload.risk.blacklisted || payload.risk.codDecision === "blocked") return { kind: "blocked" };
    const { source, successRatio } = payload.risk.courier;
    if (source === "unverified" || successRatio === null) return { kind: "unverified" };
    return {
      kind: "score",
      ratio: successRatio,
      caption: source === "bdcourier" ? copy.gaugeTrust : copy.gaugeHistory,
    };
  }

  function decisionCopy(decision: string): { title: string; detail: string; tone: string } {
    if (decision === "blocked") {
      return {
        title: copy.blockedTitle,
        detail: copy.blockedDetail,
        tone: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]",
      };
    }
    if (decision === "partial_cod") {
      return {
        title: copy.partialTitle,
        detail: copy.partialDetail,
        tone: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FBBF24]",
      };
    }
    return {
      title: copy.fullTitle,
      detail: copy.fullDetail,
      tone: "border-[#10B981]/40 bg-[#10B981]/10 text-[#34D399]",
    };
  }

  async function loadList() {
    const data = await api<{ entries: BlacklistEntry[] }>("/api/dashboard/blacklist");
    setEntries(data.entries);
    setListVersion((value) => value + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    api<{ courierPlan: CourierPlan }>("/api/dashboard/settings", { signal: controller.signal })
      .then((data) => setCourierPlan(data.courierPlan))
      .catch(() => {
        /* the check itself still explains a missing key */
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api<{ entries: BlacklistEntry[] }>("/api/dashboard/blacklist", { signal: controller.signal })
      .then((data) => setEntries(data.entries))
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "ব্ল্যাকলিস্ট লোড করা যায়নি।");
      });
    return () => controller.abort();
  }, []);

  async function onCheck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setResult(null);
    try {
      const data = await api<RiskPayload>("/api/dashboard/risk-check", {
        method: "POST",
        body: JSON.stringify({ phone }),
      });
      setResult(data);
      if (data.courierPlan) setCourierPlan(data.courierPlan);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "চেক করা যায়নি।");
    } finally {
      setPending(false);
    }
  }

  async function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await api("/api/dashboard/blacklist", {
        method: "POST",
        body: JSON.stringify({ phone, reason }),
      });
      setReason("");
      await loadList();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "যোগ করা যায়নি।");
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await api(`/api/dashboard/blacklist/${id}`, { method: "DELETE" });
      await loadList();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "মুছে ফেলা যায়নি।");
    }
  }

  const courierResult = result?.risk.courier;
  const breakdown = courierResult ? byParcels(Object.entries(courierResult.providerBreakdown)) : [];
  const decision = result ? decisionCopy(result.risk.codDecision) : null;
  const partialAdvance =
    result?.risk.codDecision === "partial_cod"
      ? copy.advanceBoth(taka(dhakaAdvance), taka(outsideDhakaAdvance))
      : null;

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <section className={`${panel} overflow-hidden text-white`}>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_17rem]">
          <form className="relative p-5 sm:p-6" onSubmit={onCheck}>
            <div className="pointer-events-none absolute -left-10 top-0 h-40 w-40 rounded-full bg-[#10B981]/20 blur-3xl" aria-hidden="true" />
            <div className="relative">
              <h2 className="text-lg font-semibold text-white">{copy.title}</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-ivory/70">{copy.body}</p>
              <div className="mt-4">
                <CourierPlanBadge plan={courierPlan} />
              </div>
              <label className="mt-5 grid gap-1.5 text-sm font-medium text-ivory/90">
                {copy.phone}
                <input className={darkField} required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder={copy.phonePh} />
              </label>
              <button className="glow-btn mt-4 w-full sm:w-auto" type="submit" disabled={pending}>
                {pending ? copy.checking : copy.check}
              </button>
            </div>
          </form>
          <div className="flex items-center justify-center border-t border-white/10 px-5 py-6 lg:border-t-0 lg:border-l">
            <TrustGauge mode={gaugeMode(result)} />
          </div>
        </div>
        {courierResult && decision ? (
          <div className="grid gap-3 border-t border-white/10 p-5 sm:p-6">
            <div className={`rounded-2xl border px-4 py-4 ${decision.tone}`}>
              <p className="text-xs font-semibold">{copy.cod}</p>
              <p className="mt-1 text-xl font-semibold">{decision.title}</p>
              {partialAdvance ? <p className="mt-1 text-sm font-semibold leading-6">{partialAdvance}</p> : null}
              <p className="mt-1 text-sm leading-6">{decision.detail}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/6 p-4 text-sm leading-6">
              <p className="font-semibold text-white">{courier(courierResult.label)}</p>
              <p className="text-ivory/75">
                {copy.ratio}: {courierResult.successRatio === null ? copy.none : <span className="font-numeric font-semibold tabular-nums text-white">{percent(courierResult.successRatio)}</span>}
                {partialAdvance ? null : (
                  <>
                    {" · "}
                    {copy.advance}: <span className="font-numeric font-semibold tabular-nums text-white">{taka(result?.risk.advanceRequired ?? 0)}</span>
                  </>
                )}
              </p>
              {courierResult.totalOrders > 0 ? (
                <p className="text-ivory/75">
                  {copy.total} <span className="font-numeric tabular-nums text-white">{count(courierResult.totalOrders)}</span>
                  {" · "}
                  {copy.delivered} <span className="font-numeric tabular-nums text-white">{count(courierResult.deliveredOrders)}</span>
                  {" · "}
                  {copy.cancelled} <span className="font-numeric tabular-nums text-white">{count(courierResult.cancelledOrders)}</span>
                </p>
              ) : null}
              {result?.risk.duplicateWarning ? <p className="text-[#FCD34D]">{copy.duplicate}</p> : null}
              {courierResult.note ? <p className="text-ivory/60">{message(courierResult.note)}</p> : null}
              {courierResult.reports && courierResult.reports.length > 0 ? (
                <div className="mt-2">
                  <p className="font-semibold text-[#FCA5A5]">{copy.reportsTitle}</p>
                  <ul className="mt-1 grid gap-1">
                    {courierResult.reports.map((report, index) => (
                      <li key={report.id || `${report.name}-${index}`}>
                        <span className="text-white">{report.name || "—"}</span>
                        {report.courierName ? ` · ${report.courierName}` : ""}
                        {report.details ? <span className="block text-ivory/70">{report.details}</span> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {breakdown.length > 0 ? (
                <ul className="mt-3 grid gap-1.5">
                  {breakdown.map(([name, stat]) => (
                    <li key={name} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#041510] px-3 py-2 ${isEmptyCourier(stat) ? "opacity-50" : "font-semibold"}`}>
                      <span className="flex items-center gap-2.5">
                        {name === "store" ? null : <CourierLogo id={name} label={stat.name?.trim() || name} />}
                        <span>{name === "store" ? copy.store : stat.name?.trim() || name}</span>
                      </span>
                      <span className="font-numeric tabular-nums text-ivory/80">
                        {stat.ratioOnly
                          ? `${stat.range ?? "—"} (${percent(stat.ratio ?? 0)})`
                          : `${count(stat.delivered)}/${count(stat.total)}${stat.ratio === null ? ` · ${copy.none}` : ` (${percent(stat.ratio)})`}`}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <NetworkBox network={result?.risk.network} />
          </div>
        ) : null}
      </section>

      <RiskyLeads
        reloadKey={listVersion}
        onChanged={onChanged}
        onBlocked={() => {
          void loadList().catch(() => undefined);
        }}
        onSettings={onSettings}
      />

      <section className={`${panel} p-5 sm:p-6`}>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EF4444]/15 text-[#FCA5A5]">
            <ShieldBan className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">{copy.listTitle}</h2>
            <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{copy.listBody}</p>
          </div>
        </div>
        <form className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" onSubmit={onAdd}>
          <label className="grid gap-1.5 text-sm font-medium text-white/80">
            {copy.reason}
            <input className={darkField} value={reason} onChange={(event) => setReason(event.target.value)} placeholder={copy.reasonPh} />
          </label>
          <button className={quietBtn} type="submit">
            {copy.add}
          </button>
        </form>
        <p className="mt-3 text-sm text-[#94A3B8]">
          {copy.willAdd}: <span className="font-numeric font-semibold tabular-nums text-white">{phone || copy.needPhone}</span>
        </p>
        {error ? <p className="mt-3 text-sm leading-6 text-[#FCA5A5]">{message(error)}</p> : null}
        {entries.length === 0 ? <p className="mt-4 text-sm leading-6 text-[#94A3B8]">{copy.empty}</p> : null}
        <ul className="mt-4 grid gap-2">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3">
              <div className="min-w-0">
                <p className="font-numeric text-sm font-semibold tabular-nums text-white">{entry.phoneNormalized}</p>
                <p className="truncate text-xs text-[#94A3B8]">{entry.reason || copy.noReason}</p>
              </div>
              <button type="button" className="shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/15" onClick={() => void remove(entry.id)}>
                {copy.remove}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
