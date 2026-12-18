"use client";

import { TrustGauge, type GaugeMode } from "@/components/dashboard/trust-gauge";
import { api } from "@/lib/api-client";
import { formatTaka } from "@/lib/format";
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
      providerBreakdown: Record<string, { total: number; delivered: number; cancelled: number; ratio: number | null }>;
    };
  };
};

function gaugeMode(result: RiskPayload | null): GaugeMode {
  if (!result) return { kind: "idle" };
  if (result.risk.blacklisted || result.risk.codDecision === "blocked") return { kind: "blocked" };
  const { source, successRatio } = result.risk.courier;
  if (source === "unverified" || successRatio === null) return { kind: "unverified" };
  return {
    kind: "score",
    ratio: successRatio,
    caption: source === "bdcourier" ? "ট্রাস্ট স্কোর" : "স্টোর হিস্ট্রি",
  };
}

function decisionCopy(decision: string, advance: number): { title: string; detail: string; tone: string } {
  if (decision === "blocked") {
    return {
      title: "অর্ডার ব্লকড",
      detail: "এই নম্বর ব্ল্যাকলিস্টে আছে। নতুন অর্ডার নেওয়া হবে না।",
      tone: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]",
    };
  }
  if (decision === "partial_cod") {
    return {
      title: `আংশিক COD: ${formatTaka(advance)} অগ্রিম`,
      detail: "bKash বা Nagad-এ এই অগ্রিম না দিলে ফুল COD যাবে না।",
      tone: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FBBF24]",
    };
  }
  return {
    title: "ফুল COD অনুমোদিত",
    detail: "এই চেক অনুযায়ী সম্পূর্ণ ক্যাশ অন ডেলিভারি প্রযোজ্য।",
      tone: "border-[#10B981]/40 bg-[#10B981]/10 text-[#34D399]",
  };
}

export function RiskTab() {
  const [phone, setPhone] = useState("");
  const [isDhaka, setIsDhaka] = useState(true);
  const [result, setResult] = useState<RiskPayload | null>(null);
  const [entries, setEntries] = useState<BlacklistEntry[]>([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function loadList() {
    const data = await api<{ entries: BlacklistEntry[] }>("/api/dashboard/blacklist");
    setEntries(data.entries);
  }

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
        body: JSON.stringify({ phone, isDhaka }),
      });
      setResult(data);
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

  const courier = result?.risk.courier;
  const breakdown = courier ? Object.entries(courier.providerBreakdown) : [];
  const decision = result ? decisionCopy(result.risk.codDecision, result.risk.advanceRequired) : null;

  return (
    <div className="grid gap-4">
      <section className={`${panel} overflow-hidden text-white`}>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_17rem]">
          <form className="relative p-5 sm:p-6" onSubmit={onCheck}>
            <div className="pointer-events-none absolute -left-10 top-0 h-40 w-40 rounded-full bg-[#10B981]/20 blur-3xl" aria-hidden="true" />
            <div className="relative">
              <h2 className="text-lg font-semibold text-white">ইনস্ট্যান্ট রিস্ক চেক</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-ivory/70">
                লাইভ API না থাকলে ফলাফল স্টোর হিস্ট্রি / আনভেরিফায়েড। নকল কুরিয়ার রেশিও দেখানো হয় না।
              </p>
              <label className="mt-5 grid gap-1.5 text-sm font-medium text-ivory/90">
                ফোন
                <input className={darkField} required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="০১৭… বা 017…" />
              </label>
              <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl bg-white/6 p-1" role="group" aria-label="ডেলিভারি এলাকা">
                {(
                  [
                    [true, "ঢাকার ভেতরে"],
                    [false, "ঢাকার বাইরে"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={isDhaka === value}
                    className={`min-h-11 rounded-xl text-sm font-semibold ${isDhaka === value ? "bg-[#10B981] text-[#041510]" : "text-white/70"}`}
                    onClick={() => setIsDhaka(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button className="glow-btn mt-4 w-full sm:w-auto" type="submit" disabled={pending}>
                {pending ? "চেক হচ্ছে…" : "রিস্ক চেক করুন"}
              </button>
            </div>
          </form>
          <div className="flex items-center justify-center border-t border-white/10 px-5 py-6 lg:border-t-0 lg:border-l">
            <TrustGauge mode={gaugeMode(result)} />
          </div>
        </div>
        {courier && decision ? (
          <div className="grid gap-3 border-t border-white/10 p-5 sm:p-6">
            <div className={`rounded-2xl border px-4 py-4 ${decision.tone}`}>
              <p className="text-xs font-semibold">স্মার্ট আংশিক COD</p>
              <p className="mt-1 text-xl font-semibold">{decision.title}</p>
              <p className="mt-1 text-sm leading-6">{decision.detail}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/6 p-4 text-sm leading-6">
              <p className="font-semibold text-white">{courier.label}</p>
              <p className="text-ivory/75">
                রেশিও: {courier.successRatio === null ? "নেই" : <span className="font-numeric font-semibold tabular-nums text-white">{courier.successRatio}%</span>}
                {" · "}অগ্রিম: <span className="font-numeric font-semibold tabular-nums text-white">{formatTaka(result?.risk.advanceRequired ?? 0)}</span>
              </p>
              {courier.totalOrders > 0 ? (
                <p className="text-ivory/75">
                  মোট <span className="font-numeric tabular-nums text-white">{courier.totalOrders}</span>
                  {" · "}ডেলিভার্ড <span className="font-numeric tabular-nums text-white">{courier.deliveredOrders}</span>
                  {" · "}বাতিল <span className="font-numeric tabular-nums text-white">{courier.cancelledOrders}</span>
                </p>
              ) : null}
              {result?.risk.duplicateWarning ? <p className="text-[#FCD34D]">গত ৩০ মিনিটে একই নম্বরে আরেকটি লিড আছে।</p> : null}
              {courier.note ? <p className="text-ivory/60">{courier.note}</p> : null}
              {breakdown.length > 0 ? (
                <ul className="mt-3 grid gap-1.5">
                  {breakdown.map(([name, stat]) => (
                    <li key={name} className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-[#041510] px-3 py-2">
                      <span>{name === "store" ? "স্টোর হিস্ট্রি" : name}</span>
                      <span className="font-numeric tabular-nums text-ivory/80">
                        {stat.delivered}/{stat.total}
                        {stat.ratio === null ? "" : ` (${stat.ratio}%)`}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>

      <section className={`${panel} p-5 sm:p-6`}>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EF4444]/15 text-[#FCA5A5]">
            <ShieldBan className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">ব্ল্যাকলিস্ট</h2>
            <p className="mt-1 text-sm leading-6 text-[#94A3B8]">এই নম্বরগুলোতে নতুন অর্ডার ব্লক হবে। যোগ করতে ওপরের ফোন নম্বর ব্যবহার হয়।</p>
          </div>
        </div>
        <form className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" onSubmit={onAdd}>
          <label className="grid gap-1.5 text-sm font-medium text-white/80">
            কারণ (ঐচ্ছিক)
            <input className={darkField} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="যেমন: বারবার রিটার্ন" />
          </label>
          <button className={quietBtn} type="submit">
            নম্বর যোগ করুন
          </button>
        </form>
        <p className="mt-3 text-sm text-[#94A3B8]">
          যোগ হবে: <span className="font-numeric font-semibold tabular-nums text-white">{phone || "আগে ফোন নম্বর লিখুন"}</span>
        </p>
        {error ? <p className="mt-3 text-sm leading-6 text-[#FCA5A5]">{error}</p> : null}
        {entries.length === 0 ? <p className="mt-4 text-sm leading-6 text-[#94A3B8]">ব্ল্যাকলিস্ট খালি। এখনো কোনো নম্বর যোগ হয়নি।</p> : null}
        <ul className="mt-4 grid gap-2">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3">
              <div className="min-w-0">
                <p className="font-numeric text-sm font-semibold tabular-nums text-white">{entry.phoneNormalized}</p>
                <p className="truncate text-xs text-[#94A3B8]">{entry.reason || "কারণ লেখা নেই"}</p>
              </div>
              <button type="button" className="shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/15" onClick={() => void remove(entry.id)}>
                সরান
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
